import { describe, expect, test } from 'bun:test';
import { compareAssignationLogOrder, computeAssignationDisplayName } from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle_assignation_log.py
// (pinned 67611077d3ee). Odoo has no unit test for these pure parts; the
// expected values are transcribed from the source.

describe('compareAssignationLogOrder (_order, :10)', () => {
  test('the newest create_date comes first', () => {
    const logs = [
      { createDate: '2026-01-01 08:00:00', dateStart: null },
      { createDate: '2026-03-01 08:00:00', dateStart: null },
      { createDate: '2026-02-01 08:00:00', dateStart: null },
    ];
    expect(logs.sort(compareAssignationLogOrder).map((log) => log.createDate)).toEqual([
      '2026-03-01 08:00:00',
      '2026-02-01 08:00:00',
      '2026-01-01 08:00:00',
    ]);
  });

  test('equal create_date sorts by date_start descending', () => {
    const logs = [
      { createDate: '2026-01-01 08:00:00', dateStart: '2026-01-01' },
      { createDate: '2026-01-01 08:00:00', dateStart: '2026-06-01' },
    ];
    expect(logs.sort(compareAssignationLogOrder).map((log) => log.dateStart)).toEqual([
      '2026-06-01',
      '2026-01-01',
    ]);
  });

  test('NULLs come first in both DESC keys', () => {
    const logs = [
      { createDate: '2026-01-01 08:00:00', dateStart: '2026-01-01' },
      { createDate: null, dateStart: null },
    ];
    expect(logs.sort(compareAssignationLogOrder)[0]?.createDate).toBeNull();
  });
});

describe('computeAssignationDisplayName (_compute_display_name, :17-20)', () => {
  test('vehicle and driver are joined', () => {
    expect(computeAssignationDisplayName({ vehicleName: 'A3', driverName: 'Bob' })).toBe(
      'A3 - Bob',
    );
  });

  test('an unset many2one name renders as False', () => {
    expect(computeAssignationDisplayName({ vehicleName: null, driverName: 'Bob' })).toBe(
      'False - Bob',
    );
    expect(computeAssignationDisplayName({ vehicleName: 'A3', driverName: null })).toBe(
      'A3 - False',
    );
  });
});
