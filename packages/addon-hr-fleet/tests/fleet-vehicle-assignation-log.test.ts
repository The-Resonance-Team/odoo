import { describe, expect, test } from 'bun:test';

import {
  assignationOverlaps,
  computeAttachmentNumber,
  formatAssignationOverlapMessage,
  planVehicleDriverFromAssignation,
  type AssignationPeriod,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_fleet/models/fleet_vehicle_assignation_log.py
//   _compute_attachment_number :35-41, _update_vehicle_driver :60-74,
//   _check_date_overlap :76-106.
// Odoo cases: odoo-old/addons/hr_fleet/tests/test_hr_fleet_driver.py
// (test_assignation_log_create_sets_vehicle_driver,
// test_assignation_overlap_validation).

describe('computeAttachmentNumber (_compute_attachment_number, :35-41)', () => {
  test('each record gets its attachment count, 0 without a row', () => {
    expect(
      computeAttachmentNumber(
        [1n, 2n],
        [
          { resId: 1n, count: 3 },
          { resId: 3n, count: 1 },
        ],
      ),
    ).toEqual([
      { docId: 1n, count: 3 },
      { docId: 2n, count: 0 },
    ]);
  });
});

describe('planVehicleDriverFromAssignation (_update_vehicle_driver, :60-74)', () => {
  const today = '2026-01-15';
  const base = {
    assignationLogId: 1n,
    vehicleId: 1n,
    vehicleDriverId: null,
    driverId: 9n,
    dateStart: '2026-01-14',
    dateEnd: '2026-01-16',
  };

  test('a today-included assignation assigns the driver and clears the change flag', () => {
    // test_assignation_log_create_sets_vehicle_driver.
    expect(
      planVehicleDriverFromAssignation({
        skipDriverHistory: false,
        assignations: [base],
        today,
      }),
    ).toEqual([
      {
        assignationLogId: 1n,
        vehicleId: 1n,
        driverId: 9n,
        planToChangeVehicle: false,
      },
    ]);
  });

  test('an existing vehicle driver is not replaced', () => {
    expect(
      planVehicleDriverFromAssignation({
        skipDriverHistory: false,
        assignations: [{ ...base, vehicleDriverId: 5n }],
        today,
      }),
    ).toEqual([]);
  });

  test('a period excluding today does not assign', () => {
    expect(
      planVehicleDriverFromAssignation({
        skipDriverHistory: false,
        assignations: [{ ...base, dateStart: '2026-01-17', dateEnd: '2026-01-19' }],
        today,
      }),
    ).toEqual([]);
    expect(
      planVehicleDriverFromAssignation({
        skipDriverHistory: false,
        assignations: [{ ...base, dateStart: '2026-01-10', dateEnd: '2026-01-12' }],
        today,
      }),
    ).toEqual([]);
  });

  test('open bounds do not exclude today', () => {
    expect(
      planVehicleDriverFromAssignation({
        skipDriverHistory: false,
        assignations: [{ ...base, dateStart: null, dateEnd: null }],
        today,
      }),
    ).toHaveLength(1);
  });

  test('a second assignation for the same vehicle in one batch is skipped', () => {
    // Odoo writes the vehicle driver inside the loop, so the next record of
    // the same vehicle already sees a driver.
    expect(
      planVehicleDriverFromAssignation({
        skipDriverHistory: false,
        assignations: [
          { ...base, assignationLogId: 1n, driverId: 9n },
          { ...base, assignationLogId: 2n, driverId: 10n },
        ],
        today,
      }),
    ).toEqual([{ assignationLogId: 1n, vehicleId: 1n, driverId: 9n, planToChangeVehicle: false }]);
  });

  test('a first assignation that does not assign leaves the vehicle free', () => {
    expect(
      planVehicleDriverFromAssignation({
        skipDriverHistory: false,
        assignations: [
          { ...base, assignationLogId: 1n, driverId: 9n, dateStart: '2026-01-17' },
          { ...base, assignationLogId: 2n, driverId: 10n },
        ],
        today,
      }),
    ).toEqual([{ assignationLogId: 2n, vehicleId: 1n, driverId: 10n, planToChangeVehicle: false }]);
  });

  test('no vehicle or the skip context does nothing', () => {
    expect(
      planVehicleDriverFromAssignation({
        skipDriverHistory: false,
        assignations: [{ ...base, vehicleId: null }],
        today,
      }),
    ).toEqual([]);
    expect(
      planVehicleDriverFromAssignation({
        skipDriverHistory: true,
        assignations: [base],
        today,
      }),
    ).toEqual([]);
  });
});

describe('assignationOverlaps (_check_date_overlap, :76-97)', () => {
  // test_assignation_overlap_validation: the base assignation is
  // yesterday -> tomorrow around today.
  const rec: AssignationPeriod = {
    assignationLogId: 1n,
    vehicleId: 1n,
    driverId: 9n,
    driverName: 'Driver A',
    vehicleName: 'Audi A3',
    dateStart: '2026-01-14',
    dateEnd: '2026-01-16',
  };
  const candidate = (overrides: Partial<AssignationPeriod>): AssignationPeriod => ({
    ...rec,
    assignationLogId: 2n,
    ...overrides,
  });

  test('no overlap when the candidate ends before the record starts', () => {
    expect(
      assignationOverlaps(candidate({ dateStart: '2026-01-10', dateEnd: '2026-01-12' }), rec),
    ).toBe(false);
  });

  test('overlap at the start, at the end and fully enclosed', () => {
    expect(
      assignationOverlaps(candidate({ dateStart: '2026-01-13', dateEnd: '2026-01-15' }), rec),
    ).toBe(true);
    expect(
      assignationOverlaps(candidate({ dateStart: '2026-01-15', dateEnd: '2026-01-17' }), rec),
    ).toBe(true);
    expect(
      assignationOverlaps(candidate({ dateStart: '2026-01-15', dateEnd: '2026-01-15' }), rec),
    ).toBe(true);
  });

  test('an open-ended record overlaps a later candidate', () => {
    const openRec = { ...rec, dateStart: '2026-01-19', dateEnd: null };
    expect(
      assignationOverlaps(candidate({ dateStart: '2026-01-20', dateEnd: '2026-01-24' }), openRec),
    ).toBe(true);
  });

  test('another vehicle or the record itself never overlaps', () => {
    expect(assignationOverlaps(candidate({ vehicleId: 2n }), rec)).toBe(false);
    expect(assignationOverlaps(candidate({ assignationLogId: 1n }), rec)).toBe(false);
  });

  test('SQL NULL comparisons are unknown and do not match', () => {
    // date_start < date_end with a NULL candidate start is unknown.
    expect(assignationOverlaps(candidate({ dateStart: null, dateEnd: '2026-01-15' }), rec)).toBe(
      false,
    );
    // Without date_end the record matches open-ended candidates.
    expect(
      assignationOverlaps(candidate({ dateStart: null, dateEnd: null }), { ...rec, dateEnd: null }),
    ).toBe(true);
  });
});

describe('formatAssignationOverlapMessage (_check_date_overlap, :99-106)', () => {
  const rec = {
    assignationLogId: 1n,
    vehicleId: 1n,
    driverId: 9n,
    driverName: 'Driver A',
    vehicleName: 'Audi A3',
    dateStart: '2026-01-14',
    dateEnd: '2026-01-16',
  };

  test('the message names the vehicle, the overlapping driver and period', () => {
    expect(
      formatAssignationOverlapMessage(rec, {
        ...rec,
        assignationLogId: 2n,
        driverName: 'Driver B',
        dateStart: '2026-01-13',
        dateEnd: null,
      }),
    ).toBe(
      'This assignment overlaps with an existing assignment for Audi A3 ' +
        '(Driver: Driver B, Period: 2026-01-13 to Ongoing)',
    );
  });

  test('a missing date renders like Python str(False)', () => {
    expect(
      formatAssignationOverlapMessage(rec, {
        ...rec,
        assignationLogId: 2n,
        dateStart: null,
      }),
    ).toContain('Period: False to 2026-01-16');
  });
});
