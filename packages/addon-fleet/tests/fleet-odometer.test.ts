import { describe, expect, test } from 'bun:test';
import {
  checkOdometerWrite,
  planOdometerWrites,
  compareOdometerOrder,
  computeOdometerDriverId,
  computeOdometerLogName,
  selectLatestOdometerValue,
} from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle.py
// (pinned 67611077d3ee).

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

  test('NaN is truthy in Python and is written', () => {
    // Odoo: `for vehicle in self if vehicle.odometer` (fleet_vehicle.py:273).
    const writes = planOdometerWrites(
      [{ id: 1n, odometer: Number.NaN, driverId: null }],
      '2026-12-11',
    );
    expect(writes).toHaveLength(1);
    expect(writes[0]?.value).toBeNaN();
  });

  test('negative zero is falsy in Python and is skipped', () => {
    expect(planOdometerWrites([{ id: 1n, odometer: -0, driverId: null }], '2026-12-11')).toEqual(
      [],
    );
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

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle_odometer.py and
// fleet_vehicle.py (pinned 67611077d3ee). Odoo has no unit test for these
// computes; the expected values are transcribed from the source.

describe('compareOdometerOrder (_order = "date desc", :10)', () => {
  test('a later date comes first', () => {
    const logs = [{ date: '2026-01-01' }, { date: '2026-03-01' }, { date: '2026-02-01' }];
    expect(logs.sort(compareOdometerOrder).map((log) => log.date)).toEqual([
      '2026-03-01',
      '2026-02-01',
      '2026-01-01',
    ]);
  });

  test('a NULL date comes first like PostgreSQL DESC', () => {
    const logs = [{ date: '2026-01-01' }, { date: null }, { date: '2026-02-01' }];
    expect(logs.sort(compareOdometerOrder).map((log) => log.date)).toEqual([
      null,
      '2026-02-01',
      '2026-01-01',
    ]);
  });
});

describe('computeOdometerDriverId (_compute_driver_id, :19-23)', () => {
  test('a set driver is kept', () => {
    expect(computeOdometerDriverId({ driverId: 3n, vehicleDriverId: 5n })).toBe(3n);
  });

  test('an empty driver takes the vehicle driver', () => {
    expect(computeOdometerDriverId({ driverId: null, vehicleDriverId: 5n })).toBe(5n);
  });

  test('both empty stays empty', () => {
    expect(computeOdometerDriverId({ driverId: null, vehicleDriverId: null })).toBeNull();
  });
});

describe('computeOdometerLogName (_compute_vehicle_log_name, :25-33)', () => {
  test('the vehicle name and the date are joined', () => {
    expect(computeOdometerLogName({ vehicleName: 'Audi A3', date: '2026-01-02' })).toBe(
      'Audi A3 / 2026-01-02',
    );
  });

  test('without a vehicle name the date is the name', () => {
    expect(computeOdometerLogName({ vehicleName: null, date: '2026-01-02' })).toBe('2026-01-02');
  });

  test('without a date the vehicle name is kept', () => {
    expect(computeOdometerLogName({ vehicleName: 'Audi A3', date: null })).toBe('Audi A3');
  });

  test('without both the name is the Python str of False', () => {
    expect(computeOdometerLogName({ vehicleName: null, date: null })).toBe('False');
    expect(computeOdometerLogName({ vehicleName: '', date: null })).toBe('False');
  });
});

describe('selectLatestOdometerValue (_get_odometer, fleet_vehicle.py:259-266)', () => {
  test('the highest value is read whatever the input order', () => {
    expect(selectLatestOdometerValue([10, 40, 25])).toBe(40);
    expect(selectLatestOdometerValue([40, 10, 25])).toBe(40);
  });

  test('a single value is its own latest', () => {
    expect(selectLatestOdometerValue([7])).toBe(7);
  });

  test('no odometer log reads 0', () => {
    expect(selectLatestOdometerValue([])).toBe(0);
  });

  test('NaN sorts above every number like PostgreSQL DESC', () => {
    expect(selectLatestOdometerValue([10, Number.NaN, 25])).toBeNaN();
    expect(selectLatestOdometerValue([5, 10])).toBe(10);
  });
});
