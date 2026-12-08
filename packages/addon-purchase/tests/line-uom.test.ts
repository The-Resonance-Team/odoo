// Odoo 20 source: odoo-old/addons/purchase/models/purchase_order_line.py:660-665
// (_compute_product_uom_qty) and :206-209 (_compute_price_unit_product_uom).
import { describe, expect, test } from 'bun:test';

import { computePurchaseLinePriceUnitProductUom, computePurchaseLineProductUomQty } from '../index';

import type { UnitOfMeasure } from '@odoo/addon-uom';

const unit: UnitOfMeasure = { id: 1n, factor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12 };
const pair: UnitOfMeasure = { id: 3n, factor: 2 };

describe('computePurchaseLineProductUomQty (_compute_product_uom_qty, :661-665)', () => {
  test('the same unit keeps the quantity', () => {
    expect(
      computePurchaseLineProductUomQty({
        productQty: 5,
        uom: unit,
        productUom: unit,
        precisionDigits: 2,
      }),
    ).toBe(5);
  });

  test('a line in dozens converts to units', () => {
    expect(
      computePurchaseLineProductUomQty({
        productQty: 2,
        uom: dozen,
        productUom: unit,
        precisionDigits: 2,
      }),
    ).toBe(24);
  });

  test('the conversion rounds UP at the Product Unit precision', () => {
    // 1 pair = 2 units; 0.333 pairs = 0.666 units, rounded UP to 0.67.
    expect(
      computePurchaseLineProductUomQty({
        productQty: 0.333,
        uom: pair,
        productUom: unit,
        precisionDigits: 2,
      }),
    ).toBe(0.67);
  });

  test('a missing product unit keeps the quantity', () => {
    expect(
      computePurchaseLineProductUomQty({
        productQty: 5,
        uom: dozen,
        productUom: null,
        precisionDigits: 2,
      }),
    ).toBe(5);
  });
});

describe('computePurchaseLinePriceUnitProductUom (_compute_price_unit_product_uom, :207-209)', () => {
  test('a display line has no product-uom price', () => {
    expect(
      computePurchaseLinePriceUnitProductUom({
        displayType: 'line_note',
        priceUnit: 10,
        uom: unit,
        productUom: pair,
      }),
    ).toBeNull();
  });

  test('a downpayment line has no product-uom price', () => {
    expect(
      computePurchaseLinePriceUnitProductUom({
        isDownpayment: true,
        priceUnit: 10,
        uom: unit,
        productUom: pair,
      }),
    ).toBeNull();
  });

  test('the price is expressed in the product unit', () => {
    // _compute_price: price * to_unit.factor / self.factor.
    expect(
      computePurchaseLinePriceUnitProductUom({
        priceUnit: 10,
        uom: unit,
        productUom: pair,
      }),
    ).toBe(20);
  });

  test('a missing product unit leaves the price unchanged', () => {
    expect(
      computePurchaseLinePriceUnitProductUom({
        priceUnit: 10,
        uom: unit,
        productUom: null,
      }),
    ).toBe(10);
  });

  test('a missing line unit throws like Odoo ensure_one', () => {
    expect(() =>
      computePurchaseLinePriceUnitProductUom({
        priceUnit: 10,
        uom: null,
        productUom: pair,
      }),
    ).toThrow();
  });
});
