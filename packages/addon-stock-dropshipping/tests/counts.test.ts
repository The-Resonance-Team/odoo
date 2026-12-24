import { describe, expect, test } from 'bun:test';

import { computePickingCounts } from '../index';

// Odoo 20 source: odoo-old/addons/stock_dropshipping/models/purchase.py:16-21
// (_compute_incoming_picking_count) and sale.py:13-18 (_compute_picking_ids).

describe('computePickingCounts', () => {
  test('dropship pickings move out of the base count', () => {
    // Odoo test_00_dropship: incoming_picking_count 0, dropship_picking_count 1
    // and delivery_count 0 when the only picking is a dropship.
    expect(computePickingCounts(1, [true])).toEqual({ regularCount: 0, dropshipCount: 1 });
  });

  test('non-dropship pickings stay in the base count', () => {
    expect(computePickingCounts(2, [false, false])).toEqual({ regularCount: 2, dropshipCount: 0 });
  });

  test('mixed pickings are split', () => {
    expect(computePickingCounts(3, [false, true, false, true])).toEqual({
      regularCount: 1,
      dropshipCount: 2,
    });
  });

  test('no pickings keep the base count', () => {
    expect(computePickingCounts(0, [])).toEqual({ regularCount: 0, dropshipCount: 0 });
  });
});
