import { describe, expect, test } from 'bun:test';

import type { QtyToDeliverInput } from '@odoo/addon-sale-stock';

import { computeKitQtyToDeliver, computeLineUomQty } from '../index';
import type { KitQtyToDeliverInput } from '../index';

import { dozen, unit } from './fixtures';

// Odoo 20 source: odoo-old/addons/sale_mrp/models/sale_order_line.py:30-48
// (_compute_qty_to_deliver) and :70-84 (compute_uom_qty). Odoo cases:
// test_sale_mrp_kit_bom.py:266-301 (test_display_qty_widget_kit_of_kit).

const baseLine: QtyToDeliverInput = {
  state: 'draft',
  isStorable: true,
  hasProductUom: true,
  productUomQty: 5,
  qtyDelivered: 0,
  moveStates: [],
};

const kitInput = (overrides: Partial<KitQtyToDeliverInput> = {}): KitQtyToDeliverInput => ({
  ...baseLine,
  productId: 100n,
  hasProduct: true,
  bomTypes: [],
  productIsKit: false,
  productType: 'product',
  components: [],
  ...overrides,
});

describe('computeKitQtyToDeliver (_compute_qty_to_deliver)', () => {
  test('the widget is hidden for a draft kit product', () => {
    expect(computeKitQtyToDeliver(kitInput({ productIsKit: true })).displayQtyWidget).toBe(false);
  });

  test('the widget is hidden for a confirmed kit (kit of kit)', () => {
    // test_display_qty_widget_kit_of_kit: a kit whose BoM contains another kit.
    expect(
      computeKitQtyToDeliver(
        kitInput({ state: 'sale', bomTypes: ['phantom'], productType: 'consu' }),
      ).displayQtyWidget,
    ).toBe(false);
  });

  test('a draft consumable with exploded components shows the widget', () => {
    expect(
      computeKitQtyToDeliver(
        kitInput({ isStorable: false, productType: 'consu', components: [200n] }),
      ).displayQtyWidget,
    ).toBe(true);
  });

  test('the product itself as only component keeps super()', () => {
    expect(
      computeKitQtyToDeliver(
        kitInput({ isStorable: false, productType: 'consu', components: [100n] }),
      ).displayQtyWidget,
    ).toBe(false);
  });

  test('the remaining quantity is unchanged', () => {
    expect(
      computeKitQtyToDeliver(kitInput({ productUomQty: 5, qtyDelivered: 2 })).qtyToDeliver,
    ).toBe(3);
  });
});

describe('computeLineUomQty (compute_uom_qty)', () => {
  test('a BoM line multiplies the new quantity by its BoM quantity', () => {
    expect(
      computeLineUomQty({
        newQty: 4,
        bomLineProductQty: 2.5,
        productUom: unit,
        moveUom: dozen,
        rounding: true,
        uomDigits: 2,
      }),
    ).toBe(10);
  });

  test('without a BoM line the quantity converts to the move UoM', () => {
    expect(
      computeLineUomQty({
        newQty: 2,
        bomLineProductQty: null,
        productUom: unit,
        moveUom: dozen,
        rounding: true,
        uomDigits: 2,
      }),
    ).toBe(0.17);
    expect(
      computeLineUomQty({
        newQty: 2,
        bomLineProductQty: null,
        productUom: unit,
        moveUom: dozen,
        rounding: false,
        uomDigits: 2,
      }),
    ).toBeCloseTo(0.1666666667, 6);
  });
});
