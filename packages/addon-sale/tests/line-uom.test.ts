// Odoo 20 source: odoo-old/addons/sale/models/sale_order_line.py:686-701.
import { describe, expect, test } from 'bun:test';

import { computeSaleLineProductUomId, computeSaleLineProductUomQty } from '../index';

describe('computeSaleLineProductUomQty (_compute_product_uom_qty, :687-690)', () => {
  test('a display line has quantity zero', () => {
    expect(computeSaleLineProductUomQty(5, 'line_section')).toBe(0);
  });

  test('a product line keeps its quantity', () => {
    expect(computeSaleLineProductUomQty(5, false)).toBe(5);
  });
});

describe('computeSaleLineProductUomId (_compute_product_uom_id, :693-701)', () => {
  test('a display line has no uom', () => {
    expect(
      computeSaleLineProductUomId({
        displayType: 'line_note',
        productId: 7,
        productUomId: 3,
        defaultUnitUomId: 1,
      }),
    ).toBeNull();
  });

  test('a productless line gets the default unit uom', () => {
    expect(
      computeSaleLineProductUomId({
        productId: null,
        productUomId: null,
        defaultUnitUomId: 1,
      }),
    ).toBe(1);
  });

  test('a product line gets the product uom', () => {
    expect(
      computeSaleLineProductUomId({
        productId: 7,
        productUomId: 3,
        defaultUnitUomId: 1,
      }),
    ).toBe(3);
  });

  test('a downpayment without product reads the empty product uom (False)', () => {
    expect(
      computeSaleLineProductUomId({
        productId: null,
        isDownpayment: true,
        productUomId: null,
        defaultUnitUomId: 1,
      }),
    ).toBeNull();
  });
});
