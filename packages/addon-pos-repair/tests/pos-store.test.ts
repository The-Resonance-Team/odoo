import { describe, expect, test } from 'bun:test';

import { computeConvertedQuantityFromSaleOrderLine } from '../index';

// Odoo 20 source: odoo-old/addons/pos_repair/static/src/overrides/pos_store.js:8-15.
// The patch returns the full product_uom_qty for repair sale order lines and
// delegates to super otherwise. The super (pos_sale) returns
// product_uom_qty - qty_invoiced (see pos_sale/static/src/app/services/pos_store.js
// and packages/addon-pos-sale getConvertedQuantityFromSaleOrderLine).
// No JS unit test ships with pos_repair at the pin; the cases below are
// transcribed from the override and the pos_sale super it composes with.

describe('computeConvertedQuantityFromSaleOrderLine (pos_store patch, :8-15)', () => {
  test('a repair line uses the full product_uom_qty', () => {
    expect(
      computeConvertedQuantityFromSaleOrderLine({
        isRepairLine: true,
        productUomQty: 3,
        qtyInvoiced: 1,
      }),
    ).toBe(3);
  });

  test('a repair line ignores invoiced quantity (discount/quotation case)', () => {
    // The patch comment: "consider repair line such as discount in a quotation".
    expect(
      computeConvertedQuantityFromSaleOrderLine({
        isRepairLine: true,
        productUomQty: 2,
        qtyInvoiced: 2,
      }),
    ).toBe(2);
  });

  test('a non-repair line falls back to product_uom_qty minus qty_invoiced', () => {
    expect(
      computeConvertedQuantityFromSaleOrderLine({
        isRepairLine: false,
        productUomQty: 5,
        qtyInvoiced: 2,
      }),
    ).toBe(3);
  });

  test('a non-repair line with nothing invoiced returns the full quantity', () => {
    expect(
      computeConvertedQuantityFromSaleOrderLine({
        isRepairLine: false,
        productUomQty: 4,
        qtyInvoiced: 0,
      }),
    ).toBe(4);
  });
});
