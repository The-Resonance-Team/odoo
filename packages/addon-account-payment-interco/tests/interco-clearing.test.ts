import { describe, expect, test } from 'bun:test';

import {
  buildIntercoLabel,
  buildPaymentClearingEntry,
  buildSettlementEntry,
  buildSettlementRef,
  computeClearingAmounts,
  computeIntercoPaidTotal,
  computeSettlementBalance,
  selectOtherIntercoAccount,
  selectSelfIntercoAccount,
  summarizeInvoiceLines,
  type IntercoCompanyFacts,
} from '@odoo/addon-account-payment-interco';

// Source: odoo-old/addons/account_payment_interco/models/account_move.py:44-134
// (Odoo 20 @ 67611077d3ee). Cases from tests/test_interco_clearing.py are cited
// where they assert pure arithmetic.

const company: IntercoCompanyFacts = {
  id: 1,
  clearingJournalId: 10,
  payableId: 20,
  receivableId: 30,
};

const roundings = { invoiceRounding: 0.01, companyRounding: 0.01 };

describe('_check_interco_clearing amounts (account_move.py:49-57)', () => {
  test('counterpart sums are negated', () => {
    expect(
      computeClearingAmounts([
        { balance: 5, amountCurrency: 10 },
        { balance: 3, amountCurrency: 6 },
      ]),
    ).toEqual({ clearingBalance: -8, clearingAmountCurrency: -16 });
  });

  test('the paid total is the absolute converted amount', () => {
    expect(
      computeIntercoPaidTotal(
        [{ currencyId: 1n, counterpartLines: [{ balance: 5, amountCurrency: -16 }] }],
        { invoiceCurrencyId: 1n, rootCompanyId: 1n, rates: [], date: '2019-06-01' },
      ),
    ).toBe(16);
  });

  test('payments without counterpart lines do not contribute', () => {
    expect(
      computeIntercoPaidTotal(
        [
          { currencyId: 1n, counterpartLines: [] },
          { currencyId: 1n, counterpartLines: [{ balance: 1, amountCurrency: -5 }] },
        ],
        { invoiceCurrencyId: 1n, rootCompanyId: 1n, rates: [], date: '2019-06-01' },
      ),
    ).toBe(5);
  });

  test('several payments add up', () => {
    expect(
      computeIntercoPaidTotal(
        [
          { currencyId: 1n, counterpartLines: [{ balance: 1, amountCurrency: -4 }] },
          { currencyId: 1n, counterpartLines: [{ balance: 1, amountCurrency: -6 }] },
        ],
        { invoiceCurrencyId: 1n, rootCompanyId: 1n, rates: [], date: '2019-06-01' },
      ),
    ).toBe(10);
  });

  test('the payment amount is converted to the invoice currency unrounded', () => {
    const rates = [
      { currency: 1n, company: 1n, day: '2019-01-01', rate: 1 },
      { currency: 2n, company: 1n, day: '2019-01-01', rate: 0.5 },
    ];
    expect(
      computeIntercoPaidTotal(
        [{ currencyId: 2n, counterpartLines: [{ balance: 5, amountCurrency: 10 }] }],
        { invoiceCurrencyId: 1n, rootCompanyId: 1n, rates, date: '2019-06-01' },
      ),
    ).toBe(20);
  });
});

describe('settlement balance (account_move.py:95-106)', () => {
  test('a payment covering the document settles it entirely', () => {
    expect(
      computeSettlementBalance({
        ...roundings,
        totalPaid: 100,
        amountTotal: 100,
        totalInvoiceBalance: 100,
      }),
    ).toBe(-100);
  });

  test('a conversion rounding difference still settles it entirely', () => {
    expect(
      computeSettlementBalance({
        ...roundings,
        totalPaid: 79.999,
        amountTotal: 80,
        totalInvoiceBalance: 80,
      }),
    ).toBe(-80);
  });

  test('an overpayment settles the document, not more', () => {
    expect(
      computeSettlementBalance({
        ...roundings,
        totalPaid: 120,
        amountTotal: 100,
        totalInvoiceBalance: 100,
      }),
    ).toBe(-100);
  });

  test('a quarter payment settles a quarter and leaves three quarters due', () => {
    // tests/test_interco_clearing.py: TestIntercoClearingPartialPayment: a
    // partially paid invoice must not be settled in full.
    expect(
      computeSettlementBalance({
        ...roundings,
        totalPaid: 20,
        amountTotal: 80,
        totalInvoiceBalance: 80,
      }),
    ).toBe(-20);
  });

  test('a partial payment is rounded in the company currency', () => {
    expect(
      computeSettlementBalance({
        ...roundings,
        totalPaid: 1,
        amountTotal: 3,
        totalInvoiceBalance: 10,
      }),
    ).toBeCloseTo(-3.33, 2);
  });

  test('a vendor bill keeps the negative sign of its payable balance', () => {
    expect(
      computeSettlementBalance({
        ...roundings,
        totalPaid: 10,
        amountTotal: 30,
        totalInvoiceBalance: -30,
      }),
    ).toBe(10);
  });
});

describe('invoice lines (account_move.py:92-94)', () => {
  test('only receivable and payable lines count, the first account is kept', () => {
    expect(
      summarizeInvoiceLines([
        { accountId: 30, accountType: 'asset_receivable', balance: 80 },
        { accountId: 40, accountType: 'income', balance: -80 },
        { accountId: 30, accountType: 'asset_receivable', balance: 5 },
      ]),
    ).toEqual({ accountId: 30, totalBalance: 85 });
  });

  test('no receivable or payable line is a null account and a zero balance', () => {
    expect(summarizeInvoiceLines([{ accountId: 40, accountType: 'income', balance: -80 }])).toEqual(
      { accountId: null, totalBalance: 0 },
    );
  });
});

describe('interco account selection (account_move.py:59-63, 108-112)', () => {
  test('the other company clears a sale through payable', () => {
    expect(selectOtherIntercoAccount(true, company)).toBe(20);
    expect(selectOtherIntercoAccount(false, company)).toBe(30);
  });

  test('the move company clears a sale through receivable', () => {
    expect(selectSelfIntercoAccount(true, company)).toBe(30);
    expect(selectSelfIntercoAccount(false, company)).toBe(20);
  });

  test('missing accounts stay null', () => {
    const empty: IntercoCompanyFacts = {
      id: 1,
      clearingJournalId: null,
      payableId: null,
      receivableId: null,
    };
    expect(selectOtherIntercoAccount(true, empty)).toBeNull();
    expect(selectSelfIntercoAccount(false, empty)).toBeNull();
  });
});

describe('entry values (account_move.py:45, 113-134)', () => {
  test('the label joins the partner display name and the move name', () => {
    expect(buildIntercoLabel('Ndovu Holdings', 'INV/2019/0001')).toBe(
      'Ndovu Holdings / INV/2019/0001',
    );
  });

  test('an unset record renders False like Python', () => {
    expect(buildIntercoLabel(null, null)).toBe('False / False');
  });

  test('the settlement reference joins the payment memos', () => {
    expect(buildSettlementRef(['INV/1', 'INV/2'])).toBe('Interco Settlement - INV/1, INV/2');
  });

  test('the payment clearing entry mirrors the counterpart lines', () => {
    expect(
      buildPaymentClearingEntry({
        journalId: 10,
        ref: 'INV/1',
        label: 'Ndovu Holdings / INV/1',
        counterpartAccountId: 100,
        otherIntercoAccountId: 20,
        movePartnerId: 7,
        moveCompanyPartnerId: 8,
        paymentCurrencyId: 2,
        clearingBalance: -8,
        clearingAmountCurrency: -16,
      }),
    ).toEqual({
      moveType: 'entry',
      journalId: 10,
      ref: 'INV/1',
      lines: [
        {
          name: 'Ndovu Holdings / INV/1',
          accountId: 100,
          partnerId: 7,
          currencyId: 2,
          amountCurrency: -16,
          balance: -8,
        },
        {
          name: 'Ndovu Holdings / INV/1',
          accountId: 20,
          partnerId: 8,
          currencyId: 2,
          amountCurrency: 16,
          balance: 8,
        },
      ],
    });
  });

  test('the settlement entry balances the interco account against the invoice line', () => {
    expect(
      buildSettlementEntry({
        journalId: 10,
        memos: ['INV/1', 'INV/2'],
        label: 'Ndovu Holdings / INV/1',
        selfIntercoAccountId: 30,
        invoiceLineAccountId: 100,
        paymentCompanyPartnerId: 8,
        paymentPartnerId: 7,
        companyCurrencyId: 1,
        clearingCounterpartBalance: -80,
      }),
    ).toEqual({
      moveType: 'entry',
      journalId: 10,
      ref: 'Interco Settlement - INV/1, INV/2',
      lines: [
        {
          name: 'Ndovu Holdings / INV/1',
          accountId: 30,
          partnerId: 8,
          currencyId: 1,
          balance: 80,
        },
        {
          name: 'Ndovu Holdings / INV/1',
          accountId: 100,
          partnerId: 7,
          currencyId: 1,
          balance: -80,
        },
      ],
    });
  });
});
