import { describe, expect, test } from 'bun:test';

import { computePickingTypeUpdateValues } from '../index';

// Odoo 20 source: odoo-old/addons/stock_fleet/models/stock_warehouse.py
// (pinned 67611077d3ee), lines 7-23. stock_fleet ships no Odoo tests.

const values = {
  pack_type_id: { id: 1n },
  pick_type_id: { id: 2n },
  out_type_id: { id: 3n },
  in_type_id: { id: 4n },
};

describe('computePickingTypeUpdateValues (_get_picking_type_update_values, :7-23)', () => {
  test('pick-pack-ship dispatches on pack and out, and docks the output location', () => {
    expect(
      computePickingTypeUpdateValues({
        values,
        deliverySteps: 'pick_pack_ship',
        outputStockLocationId: 8n,
      }),
    ).toEqual({
      pack_type_id: { id: 1n, dispatch_management: true },
      pick_type_id: { id: 2n },
      out_type_id: {
        id: 3n,
        dispatch_management: true,
        dock_ids: [[4, 8n]],
      },
      in_type_id: { id: 4n, dispatch_management: true },
    });
  });

  test('pick-ship dispatches on pick and out, and docks the output location', () => {
    expect(
      computePickingTypeUpdateValues({
        values,
        deliverySteps: 'pick_ship',
        outputStockLocationId: 8n,
      }),
    ).toEqual({
      pack_type_id: { id: 1n },
      pick_type_id: { id: 2n, dispatch_management: true },
      out_type_id: { id: 3n, dispatch_management: true, dock_ids: [[4, 8n]] },
      in_type_id: { id: 4n, dispatch_management: true },
    });
  });

  test('ship-only dispatches on out and in without a dock, and keeps the input', () => {
    const input = { ...values };
    expect(
      computePickingTypeUpdateValues({
        values: input,
        deliverySteps: 'ship_only',
        outputStockLocationId: 8n,
      }),
    ).toEqual({
      pack_type_id: { id: 1n },
      pick_type_id: { id: 2n },
      out_type_id: { id: 3n, dispatch_management: true },
      in_type_id: { id: 4n, dispatch_management: true },
    });
    expect(input).toEqual(values);
  });

  test('a missing picking type is skipped', () => {
    expect(
      computePickingTypeUpdateValues({
        values: { out_type_id: { id: 3n } },
        deliverySteps: 'pick_pack_ship',
        outputStockLocationId: 8n,
      }),
    ).toEqual({ out_type_id: { id: 3n, dispatch_management: true, dock_ids: [[4, 8n]] } });
  });
});
