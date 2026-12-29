// Odoo 20 source: odoo-old/addons/pos_sale_stock/models/sale_order.py.
// Odoo cases: pos_sale_stock/tests/test_pos_sale_flow.py (delivered quantities)
// and test_pos_sale_lot.py (read_converted lot quantities).
import { describe, expect, test } from 'bun:test';

import {
  computePosLineQty,
  computeQtyProcurementExtension,
  computeReadConvertedLotItems,
  computeSaleLinePosDeliveredQty,
} from '../index';

const productUom = { id: 1n, factor: 1 };
const saleLineUom = { id: 2n, factor: 1 };

describe('computePosLineQty (_get_pos_line_qty, sale_order.py:24-26)', () => {
  test('a positive line counts its delivered quantity', () => {
    expect(computePosLineQty({ qty: 2, qtyDelivered: 2, orderState: 'paid' })).toBe(2);
  });

  test('a refund counts its own negative quantity', () => {
    expect(computePosLineQty({ qty: -1, qtyDelivered: 0, orderState: 'paid' })).toBe(-1);
  });
});

describe('computeSaleLinePosDeliveredQty (_prepare_qty_delivered, sale_order.py:21-50)', () => {
  const base = {
    productType: 'consu',
    productUom,
    saleLineUom,
    posLines: [{ qty: 2, qtyDelivered: 2, orderState: 'paid' }],
    refundLines: [] as { qty: number; qtyDelivered: number; orderState: string }[],
    posPickingStates: ['done'],
    refundPickingStates: [] as string[],
  };

  test('the settled PoS lines are added when their pickings are all done', () => {
    expect(computeSaleLinePosDeliveredQty(base)).toBe(2);
  });

  test('refund lines are added with their own picking states', () => {
    expect(
      computeSaleLinePosDeliveredQty({
        ...base,
        refundLines: [{ qty: -1, qtyDelivered: 0, orderState: 'paid' }],
        refundPickingStates: ['done'],
      }),
    ).toBe(1);
  });

  test('a pending picking or no picking delivers nothing', () => {
    expect(
      computeSaleLinePosDeliveredQty({ ...base, posPickingStates: ['done', 'assigned'] }),
    ).toBe(0);
    expect(computeSaleLinePosDeliveredQty({ ...base, posPickingStates: [] })).toBe(0);
  });

  test('cancelled and draft PoS orders are ignored', () => {
    expect(
      computeSaleLinePosDeliveredQty({
        ...base,
        posLines: [{ qty: 2, qtyDelivered: 2, orderState: 'draft' }],
      }),
    ).toBe(0);
    expect(
      computeSaleLinePosDeliveredQty({
        ...base,
        posLines: [{ qty: 2, qtyDelivered: 2, orderState: 'cancel' }],
      }),
    ).toBe(0);
  });

  test('service products are skipped', () => {
    expect(computeSaleLinePosDeliveredQty({ ...base, productType: 'service' })).toBe(0);
  });

  test('the quantities are converted from the product UoM to the sale line UoM', () => {
    expect(computeSaleLinePosDeliveredQty({ ...base, saleLineUom: { id: 2n, factor: 2 } })).toBe(1);
  });
});

describe('computeQtyProcurementExtension (_get_qty_procurement, sale_order.py:52-59)', () => {
  const base = {
    isDownpayment: false,
    productUom,
    saleLineUom,
    posLines: [{ qty: 2, orderState: 'paid' }],
    refundLines: [{ qty: -1, orderState: 'done' }],
  };

  test('the settled PoS and refund quantities are added', () => {
    expect(computeQtyProcurementExtension(base)).toBe(1);
  });

  test('a downpayment adds nothing', () => {
    expect(computeQtyProcurementExtension({ ...base, isDownpayment: true })).toBe(0);
  });

  test('cancelled and draft orders are ignored', () => {
    expect(
      computeQtyProcurementExtension({
        ...base,
        posLines: [{ qty: 2, orderState: 'draft' }],
        refundLines: [{ qty: -1, orderState: 'cancel' }],
      }),
    ).toBe(0);
  });

  test('the quantities are converted from the product UoM to the sale line UoM', () => {
    expect(computeQtyProcurementExtension({ ...base, saleLineUom: { id: 2n, factor: 2 } })).toBe(
      0.5,
    );
  });
});

describe('computeReadConvertedLotItems (_get_read_converted_extra_items, sale_order.py:61-81)', () => {
  const moveLines = [
    { pickingId: 5n, id: 20n, lotName: 'A', quantity: 1 },
    { pickingId: 3n, id: 30n, lotName: 'B', quantity: 2 },
    { pickingId: 3n, id: 10n, lotName: 'A', quantity: 1 },
    { pickingId: 3n, id: 5n, lotName: null, quantity: 4 },
  ];

  test('untracked products add nothing', () => {
    expect(computeReadConvertedLotItems({ tracking: 'none', moveLines })).toEqual({});
  });

  test('the first picking by id keeps its lots and summed quantities', () => {
    // test_read_converted_lot_quantities_pick_then_deliver (test_pos_sale_lot.py:70):
    // two move lines of one lot each sum to the ordered quantity.
    expect(computeReadConvertedLotItems({ tracking: 'lot', moveLines })).toEqual({
      lot_names: ['A', 'B'],
      lot_qty_by_name: { A: 1, B: 2 },
    });
  });

  test('a serial tracking uses the same branch', () => {
    expect(
      computeReadConvertedLotItems({
        tracking: 'serial',
        moveLines: [{ pickingId: 1n, id: 1n, lotName: 'S1', quantity: 1 }],
      }),
    ).toEqual({ lot_names: ['S1'], lot_qty_by_name: { S1: 1 } });
  });

  test('without candidates the extra items are empty', () => {
    expect(computeReadConvertedLotItems({ tracking: 'lot', moveLines: [] })).toEqual({
      lot_names: [],
      lot_qty_by_name: {},
    });
  });
});
