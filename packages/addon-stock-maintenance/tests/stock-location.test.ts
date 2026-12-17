import { describe, expect, test } from 'bun:test';

import { buildEquipmentAction, computeEquipmentCounts } from '../index';

// Odoo 20 source: odoo-old/addons/stock_maintenance/models/stock_location.py
// (pinned 67611077d3ee), lines cited per describe. stock_maintenance ships no
// Odoo tests.

const locations = [
  { id: 1n, name: 'WH', usage: 'view', locationId: null },
  { id: 2n, name: 'Stock', usage: 'internal', locationId: 1n },
  { id: 3n, name: 'Shelf', usage: 'internal', locationId: 2n },
];

describe('computeEquipmentCounts (_compute_equipment_count, :9-13)', () => {
  test('each location counts its equipment, zero when none', () => {
    expect(computeEquipmentCounts(locations, [2n, 2n, 3n, null, 99n])).toEqual([
      { locationId: 1n, count: 0 },
      { locationId: 2n, count: 2 },
      { locationId: 3n, count: 1 },
    ]);
  });

  test('no equipment gives zero for every location', () => {
    expect(computeEquipmentCounts(locations, []).map((row) => row.count)).toEqual([0, 0, 0]);
  });
});

describe('buildEquipmentAction (action_view_equipments_records, :15-18)', () => {
  test('the maintenance equipment action is restricted to the location', () => {
    expect(
      buildEquipmentAction({
        baseAction: { type: 'ir.actions.act_window', res_model: 'maintenance.equipment' },
        locationId: 3n,
      }),
    ).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'maintenance.equipment',
      domain: [['location_id', '=', 3n]],
    });
  });
});
