import { describe, expect, test } from 'bun:test';

import { unitPriceMonetaryOptions, unitPricePlan, type CurrencyRef } from '../index';

// Expected values are transcribed from the Odoo 20 sources:
// sale/report/ir_actions_report_templates.xml:334-348 and
// l10n_din5008_sale/report/din5008_sale_templates.xml:132-138, with the
// amounts of l10n_din5008_sale/tests/test_din5008_sale_report.py:14-31.

describe('unitPricePlan', () => {
  test('a plain line shows price_unit (:338-341)', () => {
    expect(unitPricePlan({ priceUnit: 33.53 })).toEqual({
      span: 'price-unit',
      value: 33.53,
    });
  });

  test('a negative discount shows the discounted unit price (:334-337)', () => {
    expect(unitPricePlan({ priceUnit: 10, discount: -10 })).toEqual({
      span: 'discounted',
      value: 11,
    });
  });

  test('a non-negative discount keeps the plain unit price (:334,338)', () => {
    expect(unitPricePlan({ priceUnit: 10, discount: 10 })).toEqual({
      span: 'price-unit',
      value: 10,
    });
    expect(unitPricePlan({ priceUnit: 10, discount: null })).toEqual({
      span: 'price-unit',
      value: 10,
    });
    expect(unitPricePlan({ priceUnit: 10, discount: 0 })).toEqual({
      span: 'price-unit',
      value: 10,
    });
  });

  test('collapsed prices render neither span (:334,338)', () => {
    expect(unitPricePlan({ priceUnit: 10, discount: -10, collapsePrices: true })).toEqual({
      span: null,
      value: null,
    });
  });

  test('the Odoo report test amounts: 33.53 and 11.00 (test_din5008_sale_report.py:30-31)', () => {
    expect(unitPricePlan({ priceUnit: 33.53 }).value?.toFixed(2)).toBe('33.53');
    expect(unitPricePlan({ priceUnit: 10, discount: -10 }).value?.toFixed(2)).toBe('11.00');
  });
});

describe('unitPriceMonetaryOptions', () => {
  test('the options display the line currency (:133-137)', () => {
    const lineCurrency: CurrencyRef = { id: 7 };
    expect(unitPriceMonetaryOptions(lineCurrency)).toEqual({
      widget: 'monetary',
      displayCurrency: lineCurrency,
    });
  });

  test('the currency record is kept whole', () => {
    const lineCurrency = { id: 7, symbol: '€' };
    expect(unitPriceMonetaryOptions(lineCurrency).displayCurrency).toBe(lineCurrency);
  });
});
