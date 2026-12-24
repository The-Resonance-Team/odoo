// Odoo 20 source: odoo-old/addons/pos_sale_stock/models/stock_picking.py.
// Odoo cases: pos_sale_stock/tests/test_pos_sale_flow.py
// (test_settle_order_unreserve_order_lines, :207).
import { describe, expect, test } from 'bun:test';

import { shouldUnreservePosLine } from '../index';

describe('shouldUnreservePosLine (_create_move_from_pos_order_lines, stock_picking.py:9-18)', () => {
  test('a line shipped now from the PoS warehouse is unreserved', () => {
    expect(
      shouldUnreservePosLine({
        shippingDate: null,
        orderWarehouseId: 1n,
        moveLocationWarehouseIds: [1n, 1n],
      }),
    ).toBe(true);
  });

  test('a shipped later line is kept', () => {
    expect(
      shouldUnreservePosLine({
        shippingDate: new Date('2026-01-01T00:00:00Z'),
        orderWarehouseId: 1n,
        moveLocationWarehouseIds: [1n],
      }),
    ).toBe(false);
  });

  test('one move from another warehouse keeps the line', () => {
    expect(
      shouldUnreservePosLine({
        shippingDate: null,
        orderWarehouseId: 1n,
        moveLocationWarehouseIds: [1n, 2n],
      }),
    ).toBe(false);
  });

  test('no move counts as no other warehouse', () => {
    expect(
      shouldUnreservePosLine({
        shippingDate: null,
        orderWarehouseId: 1n,
        moveLocationWarehouseIds: [],
      }),
    ).toBe(true);
  });

  test('a move without a warehouse matches an order without one', () => {
    expect(
      shouldUnreservePosLine({
        shippingDate: null,
        orderWarehouseId: null,
        moveLocationWarehouseIds: [null],
      }),
    ).toBe(true);
    expect(
      shouldUnreservePosLine({
        shippingDate: null,
        orderWarehouseId: null,
        moveLocationWarehouseIds: [1n],
      }),
    ).toBe(false);
  });
});
