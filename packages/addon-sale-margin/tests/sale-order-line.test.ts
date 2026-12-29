// Odoo 20 source: odoo-old/addons/sale_margin/models/sale_order_line.py
// and odoo-old/addons/sale_margin/tests/test_sale_margin.py.
import { describe, expect, test } from 'bun:test';

import {
  computeLineMargin,
  computeLineMarginPercent,
  computeLinePurchasePrice,
  computeMarginDiscount,
  computeMarginProductQty,
  computeMarginSubtotal,
  MARGIN_PERCENT_PRECISION,
  SALE_ORDER_LINE_MARGIN_FIELDS,
  withTemplateLinePurchasePrice,
} from '../index';

const unit = { id: 1n, factor: 1 };
const dozen = { id: 2n, factor: 12 };

describe('margin line helpers (_get_subtotal, _get_product_qty, _get_discount)', () => {
  test('a delivery line (delivered, nothing ordered) is valued at price_unit * qty_delivered', () => {
    const line = { priceUnit: 10, priceSubtotal: 999, productUomQty: 0, qtyDelivered: 3 };
    expect(computeMarginSubtotal(line)).toBe(30);
    expect(computeMarginProductQty(line)).toBe(3);
  });

  test('an ordinary line uses price_subtotal and product_uom_qty', () => {
    const line = { priceUnit: 10, priceSubtotal: 25, productUomQty: 2, qtyDelivered: 7 };
    expect(computeMarginSubtotal(line)).toBe(25);
    expect(computeMarginProductQty(line)).toBe(2);
  });

  test('the discount multiplier is 1 - discount / 100', () => {
    expect(computeMarginDiscount(0)).toBe(1);
    expect(computeMarginDiscount(50)).toBe(0.5);
    expect(computeMarginDiscount(100)).toBe(0);
  });
});

describe('computeLineMargin and computeLineMarginPercent (_compute_margin, _compute_margin_percent)', () => {
  test('test_sale_margin: cost 700, 1000 x 10 gives a 3000 margin and 30%', () => {
    const line = {
      priceUnit: 1000,
      priceSubtotal: 10000,
      productUomQty: 10,
      qtyDelivered: 0,
      purchasePrice: 700,
    };
    const margin = computeLineMargin(line);
    expect(margin).toBe(3000);
    expect(computeLineMarginPercent(margin, line.priceSubtotal)).toBe(0.3);
  });

  test('test_negative_margin: a price below cost is negative, a negative price gives 100%', () => {
    const service = {
      priceUnit: 20,
      priceSubtotal: 20,
      productUomQty: 1,
      qtyDelivered: 0,
      purchasePrice: 40,
    };
    expect(computeLineMargin(service)).toBe(-20);
    expect(computeLineMarginPercent(-20, 20)).toBe(-1);
    const negative = {
      priceUnit: -100,
      priceSubtotal: -100,
      productUomQty: 1,
      qtyDelivered: 0,
      purchasePrice: 0,
    };
    expect(computeLineMargin(negative)).toBe(-100);
    expect(computeLineMarginPercent(-100, -100)).toBe(1);
  });

  test('test_margin_no_cost: no cost means the whole price is margin, 100%', () => {
    const line = {
      priceUnit: 70,
      priceSubtotal: 70,
      productUomQty: 1,
      qtyDelivered: 0,
      purchasePrice: 0,
    };
    const margin = computeLineMargin(line);
    expect(margin).toBe(70);
    expect(computeLineMarginPercent(margin, 70)).toBe(1);
  });

  test('test_margin_considering_product_qty: cost 50, 100 x 3 gives 150 and 50%', () => {
    const line = {
      priceUnit: 100,
      priceSubtotal: 300,
      productUomQty: 3,
      qtyDelivered: 0,
      purchasePrice: 50,
    };
    const margin = computeLineMargin(line);
    expect(margin).toBe(150);
    expect(computeLineMarginPercent(margin, 300)).toBe(0.5);
  });

  test('the percentage is null when the subtotal is zero', () => {
    expect(computeLineMarginPercent(10, 0)).toBeNull();
  });

  test('the percentage is rounded to 4 digits: 2700 / 77200 is stored as 0.035', () => {
    expect(MARGIN_PERCENT_PRECISION).toBe(4);
    expect(computeLineMarginPercent(2700, 77200)).toBe(0.035);
    expect(computeLineMarginPercent(1, 3)).toBe(0.3333);
  });
});

describe('computeLinePurchasePrice (_compute_purchase_price)', () => {
  const input = { productUom: unit, lineUom: unit, standardPrice: 50 };

  test('a non-product line gets 0', () => {
    expect(computeLinePurchasePrice({ ...input, isProductLine: false })).toBe(0);
  });

  test('a product line without a product leaves the field unchanged (null)', () => {
    expect(
      computeLinePurchasePrice({ ...input, isProductLine: true, productUom: null }),
    ).toBeNull();
  });

  test('the standard price is converted to the line UoM then to the line currency', () => {
    expect(
      computeLinePurchasePrice({
        isProductLine: true,
        productUom: unit,
        lineUom: dozen,
        standardPrice: 10,
      }),
    ).toBe(120);
    expect(
      computeLinePurchasePrice({
        isProductLine: true,
        productUom: unit,
        lineUom: dozen,
        standardPrice: 10,
        convertToSolCurrency: (amount) => amount * 2,
      }),
    ).toBe(240);
  });
});

describe('template line purchase price', () => {
  test('a productless line keeps its purchase price, a product line does not', () => {
    expect(
      withTemplateLinePurchasePrice({ productId: null, purchasePrice: 7, values: { a: 1 } }),
    ).toEqual({ a: 1, purchase_price: 7 });
    expect(
      withTemplateLinePurchasePrice({ productId: 3n, purchasePrice: 7, values: { a: 1 } }),
    ).toEqual({ a: 1 });
  });

  test('the field list is the fields the addon adds', () => {
    expect([...SALE_ORDER_LINE_MARGIN_FIELDS]).toEqual([
      'margin',
      'margin_percent',
      'purchase_price',
    ]);
  });
});
