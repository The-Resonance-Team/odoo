// Odoo 20 source: odoo-old/addons/point_of_sale/models/pos_order_line.py
// (_compute_amount_line_all :164-182, _onchange_qty :195-211, _is_tip_line
// :121-125, _compute_margin :241-251, _get_discount_amount :253-258,
// _has_discount :267-268, _get_price_no_discount :270-284).
import { describe, expect, test } from 'bun:test';

import {
  checkRefundQuantity,
  computeAmountLineAll,
  computeHasRefundableLines,
  computeLineMargin,
  computeOnchangeAmounts,
  computeRefundedQty,
  getDiscountAmount,
  getPriceNoDiscount,
  hasDiscount,
  isRefundableLine,
  isTipLine,
} from '../index';

import { currency, includedTax, tax } from './helpers';

describe('computeAmountLineAll (_compute_amount_line_all, pos_order_line.py:164-182)', () => {
  test('unit price times quantity with an excluded tax', () => {
    expect(
      computeAmountLineAll({
        priceUnit: 100,
        quantity: 2,
        taxes: [tax()],
        currencyRounding: currency.rounding,
        taxRoundingMethod: 'round_per_line',
        isRefundOrNegative: false,
      }),
    ).toEqual({ priceSubtotal: 200, priceSubtotalIncl: 220 });
  });

  test('the discount lowers the taxed price: price_unit * (1 - discount / 100)', () => {
    expect(
      computeAmountLineAll({
        priceUnit: 100,
        quantity: 2,
        discount: 25,
        taxes: [tax()],
        currencyRounding: currency.rounding,
        taxRoundingMethod: 'round_per_line',
        isRefundOrNegative: false,
      }),
    ).toEqual({ priceSubtotal: 150, priceSubtotalIncl: 165 });
  });

  test('a price-included tax', () => {
    expect(
      computeAmountLineAll({
        priceUnit: 110,
        quantity: 1,
        taxes: [includedTax()],
        currencyRounding: currency.rounding,
        taxRoundingMethod: 'round_per_line',
        isRefundOrNegative: false,
      }),
    ).toEqual({ priceSubtotal: 100, priceSubtotalIncl: 110 });
  });

  test('a refund or negative order forces the quantity negative and the prices positive', () => {
    const refund = computeAmountLineAll({
      priceUnit: 100,
      quantity: 2,
      taxes: [tax()],
      currencyRounding: currency.rounding,
      taxRoundingMethod: 'round_per_line',
      isRefundOrNegative: true,
    });
    expect(refund).toEqual({ priceSubtotal: 200, priceSubtotalIncl: 220 });
  });

  test('the quantity override is used, but 0 falls back to the line quantity (qty or self.qty)', () => {
    const base = {
      priceUnit: 100,
      quantity: 2,
      taxes: [tax()],
      currencyRounding: currency.rounding,
      taxRoundingMethod: 'round_per_line' as const,
      isRefundOrNegative: false,
    };
    expect(computeAmountLineAll(base, 3)).toEqual({ priceSubtotal: 300, priceSubtotalIncl: 330 });
    expect(computeAmountLineAll(base, 0)).toEqual({ priceSubtotal: 200, priceSubtotalIncl: 220 });
  });
});

describe('computeOnchangeAmounts (_onchange_qty, pos_order_line.py:195-211)', () => {
  const base = {
    priceUnit: 100,
    quantity: 2,
    currencyRounding: currency.rounding,
    taxRoundingMethod: 'round_per_line' as const,
    hasProduct: true,
  };

  test('without a product nothing is computed', () => {
    expect(computeOnchangeAmounts({ ...base, hasProduct: false, taxes: [] })).toBeNull();
  });

  test('without taxes both subtotals are the discounted price times quantity', () => {
    expect(computeOnchangeAmounts({ ...base, discount: 10, taxes: [] })).toEqual({
      priceSubtotal: 180,
      priceSubtotalIncl: 180,
    });
  });

  test('with taxes the raw totals are used, not the absolute ones', () => {
    expect(computeOnchangeAmounts({ ...base, taxes: [tax()] })).toEqual({
      priceSubtotal: 200,
      priceSubtotalIncl: 220,
    });
    expect(computeOnchangeAmounts({ ...base, quantity: -2, taxes: [tax()] })).toEqual({
      priceSubtotal: -200,
      priceSubtotalIncl: -220,
    });
  });
});

describe('isTipLine (_is_tip_line, pos_order_line.py:121-125)', () => {
  test('the tip product only counts when tips are enabled', () => {
    expect(isTipLine({ ifaceTipproduct: true, tipProductId: 7, productId: 7 })).toBe(true);
    expect(isTipLine({ ifaceTipproduct: false, tipProductId: 7, productId: 7 })).toBe(false);
    expect(isTipLine({ ifaceTipproduct: true, tipProductId: null, productId: 7 })).toBe(false);
    expect(isTipLine({ ifaceTipproduct: true, tipProductId: 7, productId: 8 })).toBe(false);
  });
});

describe('computeLineMargin (_compute_margin, pos_order_line.py:241-251)', () => {
  test('a sale: subtotal minus cost, and the margin over the subtotal', () => {
    expect(
      computeLineMargin({
        priceSubtotal: 100,
        totalCost: 60,
        isRefundOrNegative: false,
        isCombo: false,
        currencyRounding: 0.01,
      }),
    ).toEqual({ margin: 40, marginPercent: 0.4 });
  });

  test('a refund flips the subtotal sign, not the cost', () => {
    expect(
      computeLineMargin({
        priceSubtotal: 100,
        totalCost: 60,
        isRefundOrNegative: true,
        isCombo: false,
        currencyRounding: 0.01,
      }),
    ).toEqual({ margin: -160, marginPercent: 1.6 });
  });

  test('a combo line has no margin', () => {
    expect(
      computeLineMargin({
        priceSubtotal: 100,
        totalCost: 60,
        isRefundOrNegative: false,
        isCombo: true,
        currencyRounding: 0.01,
      }),
    ).toEqual({ margin: 0, marginPercent: 0 });
  });

  test('a zero subtotal gives a zero percentage', () => {
    expect(
      computeLineMargin({
        priceSubtotal: 0,
        totalCost: 0,
        isRefundOrNegative: false,
        isCombo: false,
        currencyRounding: 0.01,
      }).marginPercent,
    ).toBe(0);
  });
});

describe('getDiscountAmount and hasDiscount (pos_order_line.py:253-268)', () => {
  const base = {
    priceUnit: 100,
    quantity: 1,
    taxes: [tax()],
    currencyRounding: currency.rounding,
    taxRoundingMethod: 'round_per_line' as const,
  };

  test('the tax-included price without discount minus the stored one', () => {
    expect(getDiscountAmount({ ...base, priceSubtotalIncl: 100 })).toBe(10);
  });

  test('a negative line keeps its sign', () => {
    expect(getDiscountAmount({ ...base, priceUnit: -100, priceSubtotalIncl: -100 })).toBe(-10);
  });

  test('only a positive discount is a discount', () => {
    expect(hasDiscount(0)).toBe(false);
    expect(hasDiscount(10)).toBe(true);
  });
});

describe('getPriceNoDiscount (_get_price_no_discount, pos_order_line.py:270-284)', () => {
  const base = {
    priceUnit: 100,
    quantity: 2,
    taxes: [tax()],
    currencyRounding: currency.rounding,
    taxRoundingMethod: 'round_per_line' as const,
  };

  test('tax included or excluded as the config displays it', () => {
    expect(getPriceNoDiscount({ ...base, ifaceTaxIncluded: 'total' })).toBe(220);
    expect(getPriceNoDiscount({ ...base, ifaceTaxIncluded: 'subtotal' })).toBe(200);
  });

  test('a combo parent sums its children at the parent quantity', () => {
    expect(
      getPriceNoDiscount({
        priceUnit: 0,
        quantity: 1,
        taxes: [],
        currencyRounding: currency.rounding,
        taxRoundingMethod: 'round_per_line',
        ifaceTaxIncluded: 'total',
        comboLines: [
          { priceUnit: 6, taxes: [] },
          { priceUnit: 4, taxes: [] },
        ],
      }),
    ).toBe(10);
  });
});

describe('refund quantity checks (pos_order_line.py:97-100,195-211,433-437)', () => {
  test('never refund more than the outstanding quantity', () => {
    expect(
      checkRefundQuantity({ refundedOrderLineQty: 5, alreadyRefundedQty: -2, quantity: 2 }),
    ).toEqual({ allowed: true, outstanding: 1 });
    expect(
      checkRefundQuantity({ refundedOrderLineQty: 5, alreadyRefundedQty: -2, quantity: 4 }),
    ).toEqual({ allowed: false, outstanding: -1 });
  });

  test('a line is refundable while its quantity exceeds the refunded one', () => {
    expect(isRefundableLine({ qty: 5, refundedQty: 2 })).toBe(true);
    expect(isRefundableLine({ qty: 2, refundedQty: 2 })).toBe(false);
  });

  test('the refunded quantity negates the non-cancelled refund lines', () => {
    expect(
      computeRefundedQty([
        { qty: -2, orderState: 'paid' },
        { qty: -1, orderState: 'cancel' },
        { qty: -3, orderState: 'done' },
      ]),
    ).toBe(5);
  });

  test('lines are compared at the Product Unit precision', () => {
    expect(computeHasRefundableLines([{ qty: 1, refundedQty: 0 }], 2)).toBe(true);
    expect(computeHasRefundableLines([{ qty: 1.004, refundedQty: 1 }], 2)).toBe(false);
    expect(computeHasRefundableLines([{ qty: 1.006, refundedQty: 1 }], 2)).toBe(true);
  });
});
