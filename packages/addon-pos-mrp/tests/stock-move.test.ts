import { describe, expect, test } from 'bun:test';

import { computeLotLineQty } from '../index';

// Odoo 20 source: odoo-old/addons/pos_mrp/models/stock_picking.py:7-11 and
// the pos_stock super at odoo-old/addons/pos_stock/models/stock_move.py:158-159.

describe('computeLotLineQty', () => {
  test('a direct component move keeps the lot line quantity', () => {
    // test_pos_picking_kit_qty (test_pos_mrp_flow.py:449): the ordered
    // component move has quantity 2.
    expect(
      computeLotLineQty({
        tracking: 'lot',
        lineQty: 2,
        hasBomLine: false,
        moveProductQty: 2,
      }),
    ).toBe(2);
  });

  test('a kit BoM line move moves its own demand', () => {
    // The same Odoo test: the kit line makes a move of 0.5 even though the
    // order line quantity is 1.
    expect(
      computeLotLineQty({
        tracking: 'lot',
        lineQty: 1,
        hasBomLine: true,
        moveProductQty: 0.5,
      }),
    ).toBe(0.5);
  });

  test('a serial tracked line without BoM line counts one unit', () => {
    expect(
      computeLotLineQty({
        tracking: 'serial',
        lineQty: 3,
        hasBomLine: false,
        moveProductQty: 3,
      }),
    ).toBe(1);
  });

  test('a lot tracked line uses the absolute quantity', () => {
    expect(
      computeLotLineQty({
        tracking: 'lot',
        lineQty: -4,
        hasBomLine: false,
        moveProductQty: 4,
      }),
    ).toBe(4);
  });

  test('the BoM line branch ignores every order line quantity', () => {
    // test_kit_with_lot_tracked_component_multiple_orders
    // (test_pos_mrp_flow.py:519): several lines must not be read as one.
    for (const lineQty of [1, 2, 3]) {
      expect(
        computeLotLineQty({
          tracking: 'lot',
          lineQty,
          hasBomLine: true,
          moveProductQty: 0.5,
        }),
      ).toBe(0.5);
    }
  });

  test('the BoM line branch wins over serial tracking', () => {
    expect(
      computeLotLineQty({
        tracking: 'serial',
        lineQty: 1,
        hasBomLine: true,
        moveProductQty: 2,
      }),
    ).toBe(2);
  });
});
