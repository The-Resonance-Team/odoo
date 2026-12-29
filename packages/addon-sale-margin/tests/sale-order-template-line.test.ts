// Odoo 20 source: odoo-old/addons/sale_margin/models/sale_order_template_line.py:13-18.
import { describe, expect, test } from 'bun:test';

import { prepareTemplateOrderLineValues, SALE_ORDER_TEMPLATE_LINE_MARGIN_FIELDS } from '../index';

describe('prepareTemplateOrderLineValues (_prepare_order_line_values)', () => {
  test('a productless line passes its purchase price in the order currency', () => {
    expect(
      prepareTemplateOrderLineValues({
        productId: null,
        purchasePrice: 10,
        values: { price_unit: 5 },
        convertPrice: (amount) => amount * 2,
      }),
    ).toEqual({ price_unit: 5, purchase_price: 20 });
  });

  test('a product line keeps the template price and converts nothing', () => {
    let calls = 0;
    expect(
      prepareTemplateOrderLineValues({
        productId: 3n,
        purchasePrice: 10,
        values: { price_unit: 5 },
        convertPrice: (amount) => {
          calls += 1;
          return amount * 2;
        },
      }),
    ).toEqual({ price_unit: 5 });
    expect(calls).toBe(0);
  });

  test('the field list is the field the addon adds', () => {
    expect([...SALE_ORDER_TEMPLATE_LINE_MARGIN_FIELDS]).toEqual(['purchase_price']);
  });
});
