import { describe, expect, test } from 'bun:test';

import { filterPosOrderLinesForStockMoves } from '../index';

// Odoo 20 source: odoo-old/addons/pos_repair/models/stock_picking.py:9-10.
//   _create_move_from_pos_order_lines filters out lines whose sale order line is
//   a repair line before delegating to super.
// The addon ships only a frontend tour; the tour
// (static/tests/tours/pos_repair_tour.js) settles a repair sale order in POS
// and the Python test asserts no extra stock moves are created. The filter below
// is the pure decision that prevents those duplicate moves.

describe('filterPosOrderLinesForStockMoves (_create_move_from_pos_order_lines, :9-10)', () => {
  test('drops a POS line linked to a repair sale order line', () => {
    const repairLine = { id: 1, saleOrderLineId: 10, saleOrderLineIsRepairLine: true };
    expect(filterPosOrderLinesForStockMoves([repairLine])).toEqual([]);
  });

  test('keeps a POS line linked to a non-repair sale order line', () => {
    const normalLine = { id: 2, saleOrderLineId: 11, saleOrderLineIsRepairLine: false };
    expect(filterPosOrderLinesForStockMoves([normalLine])).toEqual([normalLine]);
  });

  test('keeps a POS line with no sale order line', () => {
    const posOnly = { id: 3, saleOrderLineId: null };
    expect(filterPosOrderLinesForStockMoves([posOnly])).toEqual([posOnly]);
  });

  test('filters only repair-linked lines from a mixed set', () => {
    const repairLine = { id: 1, saleOrderLineId: 10, saleOrderLineIsRepairLine: true };
    const normalLine = { id: 2, saleOrderLineId: 11, saleOrderLineIsRepairLine: false };
    const posOnly = { id: 3, saleOrderLineId: undefined };

    expect(filterPosOrderLinesForStockMoves([repairLine, normalLine, posOnly])).toEqual([
      normalLine,
      posOnly,
    ]);
  });

  test('preserves the original line objects', () => {
    const line = { id: 5, saleOrderLineId: 20, saleOrderLineIsRepairLine: false, extra: 'x' };
    const [kept] = filterPosOrderLinesForStockMoves([line]);
    expect(kept).toBe(line);
  });
});
