// Odoo 20 source: odoo-old/addons/pos_sale_stock/models/pos_order.py.
// Odoo cases: pos_sale_stock/tests/test_pos_sale_flow.py (settled orders and
// their stock moves).
import { describe, expect, test } from 'bun:test';

import {
  computeExpectedQtyToShipLater,
  computeNewDemandQty,
  computeQtyDeliveredForDemand,
  planWaitingPickingSync,
  shouldForceCreatePickingRealTime,
} from '../index';

const productUom = { id: 1n, factor: 1 };
const saleLineUom = { id: 2n, factor: 1 };

describe('computeExpectedQtyToShipLater (sync_from_ui, pos_order.py:30-35)', () => {
  const base = {
    posPickingStates: ['confirmed', 'assigned'],
    productType: 'consu',
    posLines: [{ qtyToMove: 2, productUom, saleLineUom }],
  };

  test('sums the qty to move when every PoS picking is confirmed or assigned', () => {
    expect(computeExpectedQtyToShipLater(base)).toBe(2);
  });

  test('a done picking or no picking expects nothing', () => {
    expect(computeExpectedQtyToShipLater({ ...base, posPickingStates: ['done'] })).toBe(0);
    expect(computeExpectedQtyToShipLater({ ...base, posPickingStates: [] })).toBe(0);
  });

  test('a service product ships nothing', () => {
    expect(computeExpectedQtyToShipLater({ ...base, productType: 'service' })).toBe(0);
  });

  test('the quantities are converted from the product UoM to the sale line UoM', () => {
    expect(
      computeExpectedQtyToShipLater({
        ...base,
        posLines: [{ qtyToMove: 2, productUom, saleLineUom: { id: 2n, factor: 2 } }],
      }),
    ).toBe(1);
  });
});

describe('computeQtyDeliveredForDemand (sync_from_ui, pos_order.py:37)', () => {
  test('the delivered quantity is at least the expected quantity', () => {
    expect(computeQtyDeliveredForDemand(1, 2)).toBe(2);
    expect(computeQtyDeliveredForDemand(3, 2)).toBe(3);
  });
});

describe('computeNewDemandQty (sync_from_ui, pos_order.py:38-41)', () => {
  test('the ordered quantity minus the delivered quantity', () => {
    expect(computeNewDemandQty({ productUomQty: 10, qtyDelivered: 4, rounding: 0.01 })).toBe(6);
  });

  test('a zero or negative comparison is clamped to zero', () => {
    expect(computeNewDemandQty({ productUomQty: 10, qtyDelivered: 10, rounding: 0.01 })).toBe(0);
    expect(computeNewDemandQty({ productUomQty: 10, qtyDelivered: 11, rounding: 0.01 })).toBe(0);
  });

  test('the comparison uses the move UoM rounding', () => {
    expect(computeNewDemandQty({ productUomQty: 10, qtyDelivered: 9.9, rounding: 0.5 })).toBe(0);
  });
});

describe('planWaitingPickingSync (sync_from_ui, pos_order.py:48-57)', () => {
  test('a picking whose moves are all zero is cancelled', () => {
    expect(
      planWaitingPickingSync([
        {
          pickingId: 1n,
          moves: [
            { quantity: 0, rounding: 0.01 },
            { quantity: 0, rounding: 0.01 },
          ],
        },
      ]),
    ).toEqual([{ pickingId: 1n, action: 'cancel' }]);
  });

  test('one non-zero move assigns the picking again', () => {
    expect(
      planWaitingPickingSync([
        {
          pickingId: 2n,
          moves: [
            { quantity: 0, rounding: 0.01 },
            { quantity: 1, rounding: 0.01 },
          ],
        },
      ]),
    ).toEqual([{ pickingId: 2n, action: 'assign' }]);
  });

  test('no move counts as all zero and each move uses its own rounding', () => {
    expect(planWaitingPickingSync([{ pickingId: 3n, moves: [] }])).toEqual([
      { pickingId: 3n, action: 'cancel' },
    ]);
    expect(
      planWaitingPickingSync([{ pickingId: 4n, moves: [{ quantity: 0.2, rounding: 0.5 }] }]),
    ).toEqual([{ pickingId: 4n, action: 'cancel' }]);
  });
});

describe('shouldForceCreatePickingRealTime (_force_create_picking_real_time, pos_order.py:61-63)', () => {
  test('a sale order origin forces the real time picking', () => {
    expect(shouldForceCreatePickingRealTime(false, true)).toBe(true);
  });

  test('the base decision is kept', () => {
    expect(shouldForceCreatePickingRealTime(true, false)).toBe(true);
    expect(shouldForceCreatePickingRealTime(false, false)).toBe(false);
  });
});
