// Odoo 20 source: odoo-old/addons/point_of_sale/models/pos_order.py
// (is_refund_or_negative :412-413, _get_order_tax_totals :496-517,
// _compute_prices :519-530, _get_rounded_amount :796-806) and
// pos_order_line.py:286-... for the base lines. The tax numbers are checked
// through pkg-tax, itself ported from account_tax.py:2771-3060 and verified
// against Odoo vectors.
import { describe, expect, test } from 'bun:test';

import {
  computeOrderPrices,
  computeOrderTaxTotals,
  getRoundedAmount,
  isRefundOrNegative,
  prepareOrderLineBaseLine,
  selectCashRounding,
} from '../index';

import { company, currency, tax } from './helpers';

describe('isRefundOrNegative (pos_order.py:412-413)', () => {
  test('the refund flag or a negative total', () => {
    expect(isRefundOrNegative({ isRefund: true, amountTotal: 10 })).toBe(true);
    expect(isRefundOrNegative({ isRefund: false, amountTotal: -10 })).toBe(true);
    expect(isRefundOrNegative({ isRefund: false, amountTotal: 10 })).toBe(false);
  });
});

describe('prepareOrderLineBaseLine (pos_order_line.py:286-...)', () => {
  test('a refund document negates the quantity and marks the line', () => {
    const line = {
      id: 1,
      priceUnit: 10,
      quantity: 2,
      discount: 5,
      taxes: [tax()],
      currency,
      rate: 1,
    };
    expect(prepareOrderLineBaseLine({ ...line, isRefundDocument: false })).toEqual({
      id: 1,
      priceUnit: 10,
      quantity: 2,
      discount: 5,
      taxes: [tax()],
      currency,
      rate: 1,
      isRefund: false,
    });
    expect(prepareOrderLineBaseLine({ ...line, isRefundDocument: true })).toMatchObject({
      quantity: -2,
      isRefund: true,
    });
  });
});

describe('selectCashRounding (_get_order_tax_totals, pos_order.py:496-517)', () => {
  const roundingMethod = {
    rounding: 0.05,
    strategy: 'add_invoice_line' as const,
    roundingMethod: 'HALF-UP' as const,
  };

  test('rounding applies only when the order has payments', () => {
    expect(
      selectCashRounding({ onlyRoundCashMethod: false, paymentMethodTypes: [], roundingMethod }),
    ).toBeNull();
  });

  test('only cash methods are considered when the config only rounds cash', () => {
    expect(
      selectCashRounding({
        onlyRoundCashMethod: true,
        paymentMethodTypes: ['bank'],
        roundingMethod,
      }),
    ).toBeNull();
    expect(
      selectCashRounding({
        onlyRoundCashMethod: true,
        paymentMethodTypes: ['bank', 'cash'],
        roundingMethod,
      }),
    ).toEqual(roundingMethod);
  });

  test('a missing rounding method means no rounding', () => {
    expect(
      selectCashRounding({ onlyRoundCashMethod: false, paymentMethodTypes: ['cash'] }),
    ).toBeNull();
  });
});

describe('computeOrderTaxTotals (_get_order_tax_totals, pos_order.py:496-517)', () => {
  const baseLine = (id: number, priceUnit: number) => ({
    id,
    priceUnit,
    quantity: 1,
    taxes: [tax()],
    currency,
    rate: 1,
  });

  test('the tax totals summary of the base lines', () => {
    const summary = computeOrderTaxTotals({
      baseLines: [prepareOrderLineBaseLine({ ...baseLine(1, 100), isRefundDocument: false })],
      currency,
      company,
    });
    expect(summary.baseAmountCurrency).toBe(100);
    expect(summary.taxAmountCurrency).toBe(10);
    expect(summary.totalAmountCurrency).toBe(110);
  });

  test('add_invoice_line cash rounding: the rounding is stored and the total rounded', () => {
    const summary = computeOrderTaxTotals({
      baseLines: [prepareOrderLineBaseLine({ ...baseLine(1, 100.02), isRefundDocument: false })],
      currency,
      company,
      cashRounding: { rounding: 0.05, strategy: 'add_invoice_line', roundingMethod: 'HALF-UP' },
    });
    // 100.02 + 10% = 110.022, rounded to 0.05 = 110.00, so a rounding of
    // 110 - 110.02 with its float noise, exactly like Odoo's subtraction.
    expect(summary.cashRoundingBaseAmountCurrency).toBe(110 - 110.02);
    expect(summary.totalAmountCurrency).toBe(110);
  });

  test('biggest_tax cash rounding moves the rounding into the tax, no rounding base', () => {
    const summary = computeOrderTaxTotals({
      baseLines: [prepareOrderLineBaseLine({ ...baseLine(1, 100.02), isRefundDocument: false })],
      currency,
      company,
      cashRounding: { rounding: 0.05, strategy: 'biggest_tax', roundingMethod: 'HALF-UP' },
    });
    expect(summary.cashRoundingBaseAmountCurrency).toBeUndefined();
    expect(summary.totalAmountCurrency).toBe(110);
    expect(summary.hasBiggestTaxCashRounding).toBe(true);
  });
});

describe('computeOrderPrices (_compute_prices, pos_order.py:519-530)', () => {
  test('paid and returned amounts from the payments', () => {
    expect(
      computeOrderPrices({
        taxTotals: { totalAmountCurrency: 110, taxAmountCurrency: 10 },
        paymentAmounts: [50, 60],
        isRefundOrNegative: false,
      }),
    ).toEqual({
      amountPaid: 110,
      amountReturn: 0,
      amountTax: 10,
      amountTotal: 110,
      amountDifference: 0,
    });
  });

  test('negative payments are returned amounts', () => {
    const prices = computeOrderPrices({
      taxTotals: { totalAmountCurrency: 110, taxAmountCurrency: 10 },
      paymentAmounts: [-5, 50],
      isRefundOrNegative: false,
    });
    expect(prices.amountPaid).toBe(45);
    expect(prices.amountReturn).toBe(5);
    expect(prices.amountDifference).toBe(-65);
  });

  test('a refund negates the tax and total, but not the difference base', () => {
    expect(
      computeOrderPrices({
        taxTotals: { totalAmountCurrency: 110, taxAmountCurrency: 10 },
        paymentAmounts: [110],
        isRefundOrNegative: true,
      }),
    ).toEqual({
      amountPaid: 110,
      amountReturn: 0,
      amountTax: -10,
      amountTotal: -110,
      amountDifference: 0,
    });
  });

  test('the cash rounding base is removed from the total', () => {
    const prices = computeOrderPrices({
      taxTotals: {
        totalAmountCurrency: 110,
        taxAmountCurrency: 10,
        cashRoundingBaseAmountCurrency: -0.02,
      },
      paymentAmounts: [110],
      isRefundOrNegative: false,
    });
    expect(prices.amountTotal).toBe(110.02);
    expect(prices.amountDifference).toBe(110 - 110.02);
  });
});

describe('getRoundedAmount (_get_rounded_amount, pos_order.py:796-806)', () => {
  const rounding = {
    rounding: 0.05,
    strategy: 'add_invoice_line' as const,
    roundingMethod: 'HALF-UP' as const,
  };
  const base = {
    cashRounding: true,
    roundingMethod: rounding,
    onlyRoundCashMethod: false,
    payments: [],
    currencyRounding: 0.01,
  };

  test('without cash rounding only the currency rounding applies', () => {
    expect(getRoundedAmount(1.005, { ...base, cashRounding: false })).toBe(1.01);
    expect(getRoundedAmount(15.72, { ...base, cashRounding: false })).toBe(15.72);
  });

  test('the whole amount is cash rounded', () => {
    expect(getRoundedAmount(15.72, base)).toBe(15.7);
    expect(
      getRoundedAmount(15.71, { ...base, roundingMethod: { ...rounding, roundingMethod: 'UP' } }),
    ).toBe(15.75);
    expect(
      getRoundedAmount(15.74, { ...base, roundingMethod: { ...rounding, roundingMethod: 'DOWN' } }),
    ).toBe(15.7);
  });

  test('only the residual settled in cash is rounded', () => {
    const onlyCash = { ...base, onlyRoundCashMethod: true };
    expect(
      getRoundedAmount(15.72, {
        ...onlyCash,
        payments: [
          { amount: 10, paymentMethodType: 'bank' },
          { amount: 5.72, paymentMethodType: 'cash' },
        ],
      }),
    ).toBe(15.7);
    expect(
      getRoundedAmount(15.72, {
        ...onlyCash,
        payments: [{ amount: 15.72, paymentMethodType: 'bank' }],
      }),
    ).toBe(15.72);
  });

  test('force round rounds the whole amount even when only cash is rounded', () => {
    expect(getRoundedAmount(15.72, { ...base, onlyRoundCashMethod: true }, true)).toBe(15.7);
  });
});
