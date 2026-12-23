import { describe, expect, test } from 'bun:test';

import { computeKitQtyProcurement } from '../index';
import type { KitProcurementInput, KitProcurementMove } from '../index';

import { unit } from './fixtures';

// Odoo 20 source: odoo-old/addons/sale_mrp/models/sale_order_line.py:132-151
// (_get_qty_procurement).

const move = (
  overrides: Partial<KitProcurementMove> & Pick<KitProcurementMove, 'id'>,
): KitProcurementMove => ({
  bomLineId: 11n,
  picked: true,
  quantity: 10,
  uom: unit,
  productUom: unit,
  productQty: 0,
  moveOrigIds: [],
  state: 'done',
  bomId: 5n,
  bomType: 'phantom',
  ruleId: 10n,
  warehouseId: 1n,
  locationDestUsage: 'customer',
  locationUsage: 'internal',
  forecastedLocationUsage: 'customer',
  originReturnedMoveId: null,
  toRefund: false,
  ...overrides,
});

const procurementInput = (overrides: Partial<KitProcurementInput> = {}): KitProcurementInput => ({
  lineId: 7n,
  bom: { uom: unit, productQty: 1 },
  moves: [],
  explodeLines: () => [
    { bomLineId: 11n, productType: 'consu', uom: unit, productUom: unit, qty: 10, originalQty: 10 },
  ],
  previousProductUomQtyByLine: null,
  productUomQty: 10,
  productUom: unit,
  uomDigits: 2,
  ...overrides,
});

describe('computeKitQtyProcurement (_get_qty_procurement)', () => {
  test('the kit quantity is converted back to the line UoM', () => {
    expect(computeKitQtyProcurement(procurementInput({ moves: [move({ id: 1n })] }))).toBe(10);
  });

  test('without a BoM Odoo falls back on super()', () => {
    expect(computeKitQtyProcurement(procurementInput({ bom: null }))).toBeNull();
  });

  test('a BoM without moves returns the previous quantity when provided', () => {
    expect(
      computeKitQtyProcurement(
        procurementInput({ previousProductUomQtyByLine: new Map([[7n, 4]]) }),
      ),
    ).toBe(4);
  });

  test('an empty previous map is falsy and falls back on super()', () => {
    expect(
      computeKitQtyProcurement(procurementInput({ previousProductUomQtyByLine: new Map() })),
    ).toBeNull();
  });

  test('cancelled and inventory moves are left out of the kit quantity', () => {
    expect(
      computeKitQtyProcurement(
        procurementInput({
          moves: [
            move({ id: 1n }),
            move({ id: 2n, state: 'cancel' }),
            move({ id: 3n, locationDestUsage: 'inventory' }),
          ],
        }),
      ),
    ).toBe(10);
  });
});
