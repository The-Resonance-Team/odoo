// Odoo 20 source: odoo-old/addons/sale_margin/models/sale_order_line.py
// (:77-109 onchanges, :144-163 _set_price_incl_taxes) and
// odoo-old/addons/sale_margin/tests/test_sale_margin.py
// (test_margin_onchanges_*, test_margin_percent_rounding_keeps_price).
// The Form is simulated by ./onchange-simulation.
import { describe, expect, test } from 'bun:test';

import {
  MARGIN_100_DISCOUNT_ERROR,
  MARGIN_100_PERCENT_COST_ERROR,
  planMarginOnchange,
  planMarginPercentOnchange,
} from '../index';

import { currency, tax } from './helpers';
import {
  expectValues,
  initialLine,
  marginValues,
  setMargin,
  setMarginPercent,
  subtotalOf,
} from './onchange-simulation';
import type { LineState, OnchangeValues } from './onchange-simulation';

const DISCOUNT = 50;

const NO_TAX_INCL_VALUES: readonly OnchangeValues[] = [
  { margin: 16.67, margin_percent: 0.25, price_unit: 66.67 },
  { margin: 25.0, margin_percent: 1 / 3, price_unit: 75 },
  { margin: 50.0, margin_percent: 0.5, price_unit: 100 },
  { margin: 75.0, margin_percent: 0.6, price_unit: 125 },
  { margin: 150.0, margin_percent: 0.75, price_unit: 200 },
];
const NO_TAX_INCL_DISCOUNT_VALUES: readonly OnchangeValues[] = NO_TAX_INCL_VALUES.map((values) => ({
  ...values,
  price_unit: values.price_unit / (1 - DISCOUNT / 100),
}));

const TAX_INCL_VALUES: readonly OnchangeValues[] = [
  { margin: -16.67, margin_percent: -0.5, price_unit: 50, purchase_price: 50 },
  { margin: 16.67, margin_percent: 0.25, price_unit: 100, purchase_price: 50 },
  { margin: 33.33, margin_percent: 0.4, price_unit: 125, purchase_price: 50 },
  { margin: 50.0, margin_percent: 0.5, price_unit: 150, purchase_price: 50 },
  { margin: 83.33, margin_percent: 0.625, price_unit: 200, purchase_price: 50 },
  { margin: 283.33, margin_percent: 0.85, price_unit: 500, purchase_price: 50 },
];
const TAX_INCL_DISCOUNT_VALUES: readonly OnchangeValues[] = TAX_INCL_VALUES.map((values) => ({
  ...values,
  price_unit: values.price_unit / (1 - DISCOUNT / 100),
}));

describe('margin onchange (test_margin_onchanges_no_tax, _tax_excl, _tax_incl)', () => {
  test('no tax', () => {
    let state = initialLine();
    for (const expected of NO_TAX_INCL_VALUES) {
      state = setMargin(state, expected.margin);
      expectValues(state, expected);
    }
    state = { ...state, discount: DISCOUNT };
    for (const expected of NO_TAX_INCL_DISCOUNT_VALUES) {
      state = setMargin(state, expected.margin);
      expectValues(state, expected);
    }
  });

  test('a price-excluded tax does not change the margin', () => {
    let state = initialLine([tax({ priceIncludeOverride: 'tax_excluded' })]);
    for (const expected of NO_TAX_INCL_VALUES) {
      state = setMargin(state, expected.margin);
      expectValues(state, expected);
    }
  });

  test('a price-included tax', () => {
    let state = initialLine([tax({ priceIncludeOverride: 'tax_included' })]);
    expectValues(state, { margin: 16.67, margin_percent: 0.25, price_unit: 100 });
    for (const expected of TAX_INCL_VALUES) {
      state = setMargin(state, expected.margin);
      expectValues(state, expected);
    }
    state = { ...state, discount: DISCOUNT };
    for (const expected of TAX_INCL_DISCOUNT_VALUES) {
      state = setMargin(state, expected.margin);
      expectValues(state, expected);
    }
  });

  test('included and excluded taxes together: only the included one is added to the price', () => {
    let state = initialLine([
      tax({ priceIncludeOverride: 'tax_excluded' }),
      tax({ id: 2, priceIncludeOverride: 'tax_included' }),
    ]);
    for (const expected of TAX_INCL_VALUES.slice(1)) {
      state = setMargin(state, expected.margin);
      expectValues(state, expected);
    }
  });

  test('a default tax follows document_tax_mode', () => {
    let state: LineState = { ...initialLine([tax()]), documentTaxMode: 'tax_excluded' };
    for (const expected of NO_TAX_INCL_VALUES) {
      state = setMargin(state, expected.margin);
      expectValues(state, expected);
    }
    state = { ...state, documentTaxMode: 'tax_included' };
    for (const expected of TAX_INCL_VALUES) {
      state = setMargin(state, expected.margin);
      expectValues(state, expected);
    }
  });

  test('a 100% discount cannot change the margin', () => {
    expect(
      planMarginOnchange({
        margin: 10,
        purchasePrice: 50,
        discount: 100,
        currencyRounding: currency.rounding,
        priceUnit: 100,
        priceSubtotal: 100,
        productUomQty: 1,
        qtyDelivered: 0,
      }),
    ).toEqual({ action: 'error', message: MARGIN_100_DISCOUNT_ERROR });
  });

  test('nothing happens without a quantity or when the margin is the computed one', () => {
    const base = {
      margin: 50,
      purchasePrice: 50,
      discount: 0,
      currencyRounding: currency.rounding,
      priceUnit: 100,
      priceSubtotal: 100,
      productUomQty: 1,
      qtyDelivered: 0,
    };
    expect(planMarginOnchange({ ...base, productUomQty: 0 })).toEqual({ action: 'none' });
    expect(planMarginOnchange(base)).toEqual({ action: 'none' });
  });
});

describe('margin percent onchange (_onchange_margin_percent)', () => {
  test('no tax', () => {
    let state = initialLine();
    for (const expected of NO_TAX_INCL_VALUES) {
      state = setMarginPercent(state, expected.margin_percent);
      expectValues(state, expected);
    }
  });

  test('a price-included tax', () => {
    let state = initialLine([tax({ priceIncludeOverride: 'tax_included' })]);
    for (const expected of TAX_INCL_VALUES) {
      state = setMarginPercent(state, expected.margin_percent);
      expectValues(state, expected);
    }
  });

  test('test_margin_percent_rounding_keeps_price: the stored 0.035 is not a typed value', () => {
    const line = { ...initialLine(), priceUnit: 77200, purchasePrice: 74500 };
    const subtotal = subtotalOf(line);
    const { margin, marginPercent } = marginValues(line);
    expect(margin).toBe(2700);
    expect(marginPercent).toBe(0.035);
    expect(
      planMarginPercentOnchange({
        margin,
        marginPercent: marginPercent ?? 0,
        purchasePrice: 74500,
        discount: 0,
        subtotal,
      }),
    ).toEqual({ action: 'none' });
  });

  test('100% is refused when the cost is not 0, and does nothing when it is', () => {
    const base = { margin: 50, marginPercent: 1, discount: 0, subtotal: 100 };
    expect(planMarginPercentOnchange({ ...base, purchasePrice: 50 })).toEqual({
      action: 'error',
      message: MARGIN_100_PERCENT_COST_ERROR,
    });
    expect(planMarginPercentOnchange({ ...base, purchasePrice: 0 })).toEqual({ action: 'none' });
  });

  test('nothing happens without a subtotal or when the percentage is the computed one', () => {
    const base = { margin: 50, marginPercent: 0.5, purchasePrice: 50, discount: 0 };
    expect(planMarginPercentOnchange({ ...base, subtotal: 0 })).toEqual({ action: 'none' });
    expect(planMarginPercentOnchange({ ...base, subtotal: 100 })).toEqual({ action: 'none' });
  });
});
