import { describe, expect, test } from 'bun:test';

import { checkOdometerWrite, computeOdometerValue, planOdometerWrites } from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle.py
// (pinned 67611077d3ee).

describe('computeOdometerValue (_get_odometer, :259-266)', () => {
  test('the highest odometer value is shown', () => {
    // The source searches order='value desc', limit=1.
    expect(computeOdometerValue([{ value: 1200 }, { value: 3400 }, { value: 900 }])).toBe(3400);
  });

  test('a vehicle without logs shows zero', () => {
    expect(computeOdometerValue([])).toBe(0);
  });
});

describe('planOdometerWrites (_set_odometer, :268-276)', () => {
  test('one log per vehicle with a truthy odometer', () => {
    expect(
      planOdometerWrites(
        [
          { id: 1n, odometer: 150, driverId: 5n },
          { id: 2n, odometer: 0, driverId: 6n },
          { id: 3n, odometer: 42, driverId: null },
        ],
        '2026-12-11',
      ),
    ).toEqual([
      { value: 150, date: '2026-12-11', vehicleId: 1n, driverId: 5n },
      { value: 42, date: '2026-12-11', vehicleId: 3n, driverId: null },
    ]);
  });

  test('a negative value is truthy in Python and is written', () => {
    expect(
      planOdometerWrites([{ id: 1n, odometer: -5, driverId: null }], '2026-12-11'),
    ).toHaveLength(1);
  });
});

describe('checkOdometerWrite (write, :415-417)', () => {
  test('a lower odometer is rejected with the UserError message', () => {
    expect(checkOdometerWrite(1000, 999)).toBe(
      'The odometer value cannot be lower than the previous one.',
    );
  });

  test('equal and higher values pass', () => {
    expect(checkOdometerWrite(1000, 1000)).toBeNull();
    expect(checkOdometerWrite(1000, 1001)).toBeNull();
  });
});
