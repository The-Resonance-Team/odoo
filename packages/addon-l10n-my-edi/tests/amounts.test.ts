import { describe, expect, test } from 'bun:test';

import {
  compareAmounts,
  documentPaidAmounts,
  exchangeRateValues,
  paidAmounts,
  prepaidAmount,
  roundHalfUp,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
// (Odoo 20 @ 67611077d3ee): the exchange rate :432-446, the monetary totals
// :192-207, :448-470 and _l10n_my_edi_get_prepaid_amount :803-827, plus
// odoo/tools/float_utils.py float_round/float_compare.

describe('roundHalfUp (odoo/tools/float_utils.py:72-155)', () => {
  test('rounds to the given step', () => {
    expect(roundHalfUp(1.234, 0.01)).toBe(1.23);
    expect(roundHalfUp(1.235, 0.01)).toBe(1.24);
    expect(roundHalfUp(-1.235, 0.01)).toBe(-1.24);
    expect(roundHalfUp(2.5, 1)).toBe(3);
    expect(roundHalfUp(0, 0.01)).toBe(0);
  });

  test('corrects IEEE-754 representation error like Odoo', () => {
    // 1.005 is stored slightly below the tie.
    expect(roundHalfUp(1.005, 0.01)).toBe(1.01);
    expect(roundHalfUp(2.675, 0.01)).toBe(2.68);
  });
});

describe('compareAmounts (res.currency.compare_amounts)', () => {
  test('compares after rounding', () => {
    expect(compareAmounts(1000, 1000, 0.01)).toBe(0);
    expect(compareAmounts(1000.004, 1000, 0.01)).toBe(0);
    expect(compareAmounts(1000.006, 1000, 0.01)).toBe(1);
    expect(compareAmounts(999.99, 1000, 0.01)).toBe(-1);
  });
});

describe('exchange rate (account_edi_xml_ubl_my.py:432-446)', () => {
  test('nothing is emitted for MYR', () => {
    expect(
      exchangeRateValues({
        currencyName: 'MYR',
        totalCompanyCurrency: 100,
        totalCurrency: 100,
        myrRounding: 0.01,
      }),
    ).toBeNull();
  });

  test('the rate goes from the document currency to MYR', () => {
    expect(
      exchangeRateValues({
        currencyName: 'EUR',
        totalCompanyCurrency: 200,
        totalCurrency: 400,
        myrRounding: 0.01,
      }),
    ).toEqual({ sourceCurrencyCode: 'EUR', targetCurrencyCode: 'MYR', calculationRate: 0.5 });
  });

  test('a zero currency total falls back to a divisor of one', () => {
    expect(
      exchangeRateValues({
        currencyName: 'EUR',
        totalCompanyCurrency: -123.456,
        totalCurrency: 0,
        myrRounding: 0.01,
      })?.calculationRate,
    ).toBe(123.46);
  });
});

describe('prepaid amount (account_edi_xml_ubl_my.py:803-827)', () => {
  const base = {
    invoiceDate: '2024-10-10',
    amountTotal: 1000,
    currencyRounding: 0.01,
  };
  const partial = (amount: number, date: string, overrides = {}) => ({
    amount,
    moveId: amount,
    moveType: 'out_payment',
    date,
    ...overrides,
  });

  test('no invoice date means no prepayment', () => {
    expect(
      prepaidAmount({ ...base, invoiceDate: null, partials: [partial(200, '2024-10-05')] }),
    ).toBe(0);
  });

  test('a payment on or after the invoice date is a settlement, not a prepayment (test_21, test_22)', () => {
    expect(prepaidAmount({ ...base, partials: [partial(500, '2024-10-10')] })).toBe(0);
    expect(prepaidAmount({ ...base, partials: [partial(500, '2024-10-15')] })).toBe(0);
  });

  test('only the portion paid before the invoice date counts (test_23)', () => {
    expect(
      prepaidAmount({
        ...base,
        partials: [partial(200, '2024-10-05'), partial(800, '2024-10-10')],
      }),
    ).toBe(200);
  });

  test('a full advance payment is reported as zero (test_24)', () => {
    expect(
      prepaidAmount({ ...base, amountTotal: 1000, partials: [partial(1000, '2024-10-01')] }),
    ).toBe(0);
  });

  test('exchange difference entries are excluded (test_27)', () => {
    expect(
      prepaidAmount({
        ...base,
        partials: [partial(200, '2024-10-05'), partial(15, '2024-10-05', { moveId: 99 })],
        exchangeDiffMoveIds: [99],
      }),
    ).toBe(200);
  });

  test('credit and debit notes are not prepayments (test_29)', () => {
    expect(
      prepaidAmount({
        ...base,
        partials: [partial(200, '2024-10-05', { moveType: 'out_refund' })],
      }),
    ).toBe(0);
    expect(
      prepaidAmount({ ...base, partials: [partial(200, '2024-10-05', { moveType: 'in_refund' })] }),
    ).toBe(0);
  });

  test('an undated partial is ignored', () => {
    expect(prepaidAmount({ ...base, partials: [partial(200, '', { date: null })] })).toBe(0);
  });
});

describe('paid amounts (account_edi_xml_ubl_my.py:192-207)', () => {
  test('company currency uses the invoice rate, document currency does not', () => {
    expect(
      paidAmounts([
        { invoiceCurrencyRate: 0.5, prepaidAmount: 1100 },
        { invoiceCurrencyRate: 2, prepaidAmount: 100 },
      ]),
    ).toEqual({ totalPaidAmount: 750, totalPaidAmountCurrency: 1200 });
  });
});

describe('document paid and payable amounts (account_edi_xml_ubl_my.py:448-470)', () => {
  const common = {
    documentTypeCode: '01',
    isConsolidated: false,
    isAdjustment: false,
    taxInclusiveAmount: 2200,
  };

  test('no prepayment omits the node and keeps the full payable amount', () => {
    expect(documentPaidAmounts({ ...common, totalPaidAmount: 0 })).toEqual({
      prepaidAmount: null,
      payableAmount: 2200,
    });
  });

  test('a prepayment reduces the payable amount', () => {
    expect(documentPaidAmounts({ ...common, totalPaidAmount: 1100 })).toEqual({
      prepaidAmount: 1100,
      payableAmount: 1100,
    });
  });

  test('consolidated documents report no prepayment', () => {
    expect(documentPaidAmounts({ ...common, isConsolidated: true, totalPaidAmount: 1100 })).toEqual(
      {
        prepaidAmount: null,
        payableAmount: 2200,
      },
    );
  });

  test('adjustment notes report no prepayment', () => {
    expect(
      documentPaidAmounts({
        ...common,
        documentTypeCode: '02',
        isAdjustment: true,
        totalPaidAmount: 1100,
      }),
    ).toEqual({
      prepaidAmount: null,
      payableAmount: 2200,
    });
  });
});
