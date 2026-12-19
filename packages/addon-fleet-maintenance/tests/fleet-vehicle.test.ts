import { describe, expect, test } from 'bun:test';

import { computeEquipmentCount } from '../index';

// Odoo 20 source: odoo-old/addons/fleet_maintenance/models/fleet_vehicle.py
// (pinned 67611077d3ee), _compute_equipment_count :12-20.

describe('computeEquipmentCount (_compute_equipment_count, :12-20)', () => {
  const equipmentCounts = new Map<bigint, number>([
    [1n, 2],
    [2n, 0],
  ]);

  test('a vehicle with read-group rows gets its count', () => {
    expect(computeEquipmentCount({ vehicleId: 1n, equipmentCounts })).toBe(2);
  });

  test('a counted row of zero stays zero', () => {
    expect(computeEquipmentCount({ vehicleId: 2n, equipmentCounts })).toBe(0);
  });

  test('a vehicle without a row counts zero', () => {
    expect(computeEquipmentCount({ vehicleId: 3n, equipmentCounts })).toBe(0);
    expect(computeEquipmentCount({ vehicleId: 3n, equipmentCounts: new Map() })).toBe(0);
  });
});
