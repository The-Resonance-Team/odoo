import { describe, expect, test } from 'bun:test';

import { computeVehicleModelCategoryDisplayName } from '../index';

// Odoo 20 source: odoo-old/addons/stock_fleet/models/fleet_vehicle_model.py
// (pinned 67611077d3ee), lines 15-25. stock_fleet ships no Odoo tests.

describe('computeVehicleModelCategoryDisplayName (_compute_display_name, :15-25)', () => {
  test('the capacities are appended in parentheses', () => {
    expect(
      computeVehicleModelCategoryDisplayName({
        displayName: 'Truck',
        weightCapacity: 3.5,
        weightUomName: 't',
        volumeCapacity: 20,
        volumeUomName: 'm³',
      }),
    ).toBe('Truck (3.5 t, 20.0 m³)');
  });

  test("the locale list format is the caller's", () => {
    expect(
      computeVehicleModelCategoryDisplayName({
        displayName: 'Truck',
        weightCapacity: 3.5,
        weightUomName: 't',
        volumeCapacity: 0,
        volumeUomName: 'm³',
        formatList: (items) => items.join(' and '),
      }),
    ).toBe('Truck (3.5 t)');
    expect(
      computeVehicleModelCategoryDisplayName({
        displayName: 'Truck',
        weightCapacity: 3.5,
        weightUomName: 't',
        volumeCapacity: 20,
        volumeUomName: 'm³',
        formatList: (items) => items.join(' and '),
      }),
    ).toBe('Truck (3.5 t and 20.0 m³)');
  });

  test('no capacity keeps the plain name', () => {
    expect(
      computeVehicleModelCategoryDisplayName({
        displayName: 'Truck',
        weightCapacity: 0,
        weightUomName: 't',
        volumeCapacity: 0,
        volumeUomName: 'm³',
      }),
    ).toBe('Truck');
  });
});
