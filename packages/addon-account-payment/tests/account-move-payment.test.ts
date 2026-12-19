import { describe, expect, test } from 'bun:test';

import {
  computeAmountPaid,
  computeAuthorizedTransactionIds,
  computeDefaultPaymentLinkValues,
  computeTransactionCount,
  getOnlinePaymentErrorCodes,
  hasToBePaid,
  type MovePaymentInput,
  type MoveTransactionRef,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_payment/models/account_move.py.

const tx = (overrides: Partial<MoveTransactionRef>): MoveTransactionRef => ({
  id: 1n,
  state: 'done',
  providerCode: 'stripe',
  amount: 100,
  ...overrides,
});

describe('move transaction computes (:30-51)', () => {
  const transactions = [
    tx({ id: 1n, state: 'authorized', amount: 10 }),
    tx({ id: 2n, state: 'done', amount: 20 }),
    tx({ id: 3n, state: 'pending', amount: 40 }),
    tx({ id: 4n, state: 'error', amount: 80 }),
  ];

  test('authorized ids only', () => {
    expect(computeAuthorizedTransactionIds(transactions)).toEqual([1n]);
  });

  test('count is every transaction', () => {
    expect(computeTransactionCount(transactions)).toBe(4);
  });

  test('amount paid sums authorized and done', () => {
    expect(computeAmountPaid(transactions)).toBe(30);
    expect(computeAmountPaid([])).toBe(0);
  });
});

describe('hasToBePaid (account_move.py:53-70)', () => {
  const base: MovePaymentInput = {
    transactions: [tx({ state: 'done' })],
    enabledFeature: true,
    amountResidual: 50,
    moveState: 'posted',
    paymentState: 'partial',
    isAmountResidualZero: false,
    amountTotal: 100,
    moveType: 'out_invoice',
  };

  test('a posted, partially paid outgoing invoice with the feature on', () => {
    expect(hasToBePaid(base)).toBe(true);
  });

  test('the feature, the state, the payment state, the total and the type must fit', () => {
    expect(hasToBePaid({ ...base, enabledFeature: false })).toBe(false);
    expect(hasToBePaid({ ...base, moveState: 'draft' })).toBe(false);
    expect(hasToBePaid({ ...base, paymentState: 'paid' })).toBe(false);
    expect(hasToBePaid({ ...base, amountTotal: 0 })).toBe(false);
    expect(hasToBePaid({ ...base, moveType: 'in_invoice' })).toBe(false);
    expect(hasToBePaid({ ...base, isAmountResidualZero: true })).toBe(false);
  });

  test('a pending or authorized real-provider transaction blocks it', () => {
    expect(
      hasToBePaid({ ...base, transactions: [tx({ state: 'pending', providerCode: 'stripe' })] }),
    ).toBe(false);
    expect(
      hasToBePaid({ ...base, transactions: [tx({ state: 'authorized', providerCode: 'stripe' })] }),
    ).toBe(false);
    // 'none' and 'custom' providers are not considered pending.
    expect(
      hasToBePaid({ ...base, transactions: [tx({ state: 'pending', providerCode: 'custom' })] }),
    ).toBe(true);
  });

  test('a zero residual is still payable when there is no transaction (Python or)', () => {
    expect(
      hasToBePaid({ ...base, transactions: [], amountResidual: 0, isAmountResidualZero: false }),
    ).toBe(true);
    expect(
      hasToBePaid({ ...base, transactions: [], amountResidual: 0, isAmountResidualZero: true }),
    ).toBe(false);
  });
});

describe('getOnlinePaymentErrorCodes (account_move.py:72-97)', () => {
  const base: MovePaymentInput = {
    transactions: [],
    enabledFeature: true,
    amountResidual: 50,
    moveState: 'posted',
    paymentState: 'partial',
    isAmountResidualZero: false,
    amountTotal: 100,
    moveType: 'out_invoice',
  };

  test('a payable invoice has no error', () => {
    expect(getOnlinePaymentErrorCodes(base)).toEqual([]);
  });

  test('every reason is reported in Odoo order', () => {
    expect(
      getOnlinePaymentErrorCodes({
        ...base,
        transactions: [tx({ state: 'pending' })],
        enabledFeature: false,
        amountResidual: 0,
        isAmountResidualZero: true,
        moveState: 'draft',
        moveType: 'in_invoice',
      }),
    ).toEqual([
      'feature_disabled',
      'no_amount_to_pay',
      'not_posted',
      'already_paid',
      'not_out_invoice',
      'pending_transactions',
    ]);
  });

  test('existing transactions report no amount to pay even with a residual', () => {
    expect(getOnlinePaymentErrorCodes({ ...base, transactions: [tx({ state: 'done' })] })).toEqual([
      'no_amount_to_pay',
    ]);
  });

  test('a zero residual reports both no amount and already paid', () => {
    expect(
      getOnlinePaymentErrorCodes({ ...base, amountResidual: 0, isAmountResidualZero: true }),
    ).toEqual(['no_amount_to_pay', 'already_paid']);
  });
});

describe('computeDefaultPaymentLinkValues (account_move.py:131-163)', () => {
  test('the next installment lists the open installments with formatted dates', () => {
    expect(
      computeDefaultPaymentLinkValues({
        nextPaymentValues: {
          amountDue: 100,
          installmentState: 'next',
          nextAmountToPay: 30,
          notReconciledInstallments: [
            {
              type: 'next',
              number: 1,
              amountResidualCurrencyUnsigned: 30,
              dateMaturity: '2026-01-01',
            },
          ],
        },
        currencyId: 1n,
        partnerId: 2n,
        formatDate: (date) => `<${date}>`,
      }),
    ).toEqual({
      currencyId: 1n,
      partnerId: 2n,
      openInstallments: [{ type: 'next', number: 1, amount: 30, dateMaturity: '<2026-01-01>' }],
      amount: 30,
      invoiceAmountDue: 100,
    });
  });

  test('an early payment discount moves the amount due and adds the discount info', () => {
    expect(
      computeDefaultPaymentLinkValues({
        nextPaymentValues: {
          amountDue: 100,
          installmentState: 'epd',
          nextAmountToPay: 90,
          discountDate: '2026-01-15',
        },
        currencyId: 1n,
        partnerId: 2n,
      }),
    ).toEqual({
      currencyId: 1n,
      partnerId: 2n,
      openInstallments: [],
      amount: 90,
      invoiceAmountDue: 90,
      hasEligibleEpd: true,
      discountDate: '2026-01-15',
    });
  });

  test('another state keeps the amount due and lists no installment', () => {
    expect(
      computeDefaultPaymentLinkValues({
        nextPaymentValues: {
          amountDue: 100,
          installmentState: 'before_date',
          nextAmountToPay: 30,
        },
        currencyId: 1n,
        partnerId: 2n,
      }),
    ).toEqual({
      currencyId: 1n,
      partnerId: 2n,
      openInstallments: [],
      amount: 30,
      invoiceAmountDue: 100,
    });
  });

  test('no payment values give no amounts, as in the no-invoice-line test', () => {
    expect(
      computeDefaultPaymentLinkValues({
        nextPaymentValues: {
          amountDue: null,
          installmentState: null,
          nextAmountToPay: null,
        },
        currencyId: 1n,
        partnerId: 2n,
      }),
    ).toEqual({
      currencyId: 1n,
      partnerId: 2n,
      openInstallments: [],
      amount: null,
      invoiceAmountDue: null,
    });
  });
});
