import { describe, expect, test } from 'bun:test';
import {
  computeAutoCheckOutTolerance,
  type AutoCheckOutToleranceValues,
} from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_attendance/models/hr_attendance.py
// (pinned 67611077d3ee) and odoo-old/addons/hr_attendance/tests/
// test_hr_attendance_process.py.

function toleranceValues(
  overrides: Partial<AutoCheckOutToleranceValues> = {},
): AutoCheckOutToleranceValues {
  return {
    attendances: [
      {
        id: 1,
        employeeId: 10,
        companyId: 1,
        date: '2025-03-05',
        checkIn: new Date('2025-03-05T08:00:00Z'),
        breakDuration: 0,
      },
    ],
    previousAttendances: [],
    toleranceByCompany: new Map([[1, 0]]),
    employeeTz: () => 'UTC',
    expectedWorkedHours: () => 4,
    now: new Date('2025-03-05T22:00:00Z'),
    ...overrides,
  };
}

function writes(values: AutoCheckOutToleranceValues): [number, string, string][] {
  return computeAutoCheckOutTolerance(values).map((write) => [
    write.id,
    write.checkOut.toISOString(),
    write.outMode,
  ]);
}

describe('tolerance auto check-out', () => {
  // _cron_auto_check_out_tolerance (:524-591). Odoo case:
  // test_auto_check_out_two_weeks_calendar (test_hr_attendance_process.py:423-449).
  test('the excess over the expected hours is clipped', () => {
    // check-in 08:00, now 22:00, expected 4h: check out at 12:00.
    expect(writes(toleranceValues())).toEqual([[1, '2025-03-05T12:00:00.000Z', 'auto_check_out']]);
    expect(writes(toleranceValues({ expectedWorkedHours: () => 8 }))).toEqual([
      [1, '2025-03-05T16:00:00.000Z', 'auto_check_out'],
    ]);
  });

  test('the tolerance is added to the expected hours', () => {
    expect(
      writes(
        toleranceValues({
          expectedWorkedHours: () => 8,
          toleranceByCompany: new Map([[1, 1]]),
        }),
      ),
    ).toEqual([[1, '2025-03-05T17:00:00.000Z', 'auto_check_out']]);
  });

  test('the hours already worked that local day are deducted', () => {
    expect(
      writes(
        toleranceValues({
          attendances: [
            {
              id: 1,
              employeeId: 10,
              companyId: 1,
              date: '2025-03-05',
              checkIn: new Date('2025-03-05T13:00:00Z'),
              breakDuration: 0,
            },
          ],
          previousAttendances: [
            {
              employeeId: 10,
              date: '2025-03-05',
              checkIn: new Date('2025-03-05T08:00:00Z'),
              checkOut: new Date('2025-03-05T12:00:00Z'),
              workedHours: 4,
            },
          ],
          expectedWorkedHours: () => 8,
        }),
      ),
    ).toEqual([[1, '2025-03-05T17:00:00.000Z', 'auto_check_out']]);
  });

  test('previous durations are grouped by the local day of their check-in', () => {
    // 23:30 UTC is already the next day in Brussels, so it is not the open
    // attendance's (Mar 5) day and is not deducted.
    expect(
      writes(
        toleranceValues({
          attendances: [
            {
              id: 1,
              employeeId: 10,
              companyId: 1,
              date: '2025-03-05',
              checkIn: new Date('2025-03-05T08:00:00Z'),
              breakDuration: 0,
            },
          ],
          previousAttendances: [
            {
              employeeId: 10,
              date: '2025-03-06',
              checkIn: new Date('2025-03-05T23:30:00Z'),
              checkOut: new Date('2025-03-06T01:30:00Z'),
              workedHours: 2,
            },
          ],
          employeeTz: () => 'Europe/Brussels',
        }),
      ),
    ).toEqual([[1, '2025-03-05T12:00:00.000Z', 'auto_check_out']]);
  });

  test('previous attendances before the earliest open check-in day are ignored', () => {
    expect(
      writes(
        toleranceValues({
          attendances: [
            {
              id: 1,
              employeeId: 10,
              companyId: 1,
              date: '2025-03-12',
              checkIn: new Date('2025-03-12T08:00:00Z'),
              breakDuration: 0,
            },
          ],
          previousAttendances: [
            {
              employeeId: 10,
              date: '2025-03-11',
              checkIn: new Date('2025-03-11T20:00:00Z'),
              checkOut: new Date('2025-03-11T22:00:00Z'),
              workedHours: 2,
            },
          ],
          expectedWorkedHours: () => 8,
          now: new Date('2025-03-12T22:00:00Z'),
        }),
      ),
    ).toEqual([[1, '2025-03-12T16:00:00.000Z', 'auto_check_out']]);
  });

  test('the break is deducted from the worked hours', () => {
    expect(
      writes(
        toleranceValues({
          attendances: [
            {
              id: 1,
              employeeId: 10,
              companyId: 1,
              date: '2025-03-05',
              checkIn: new Date('2025-03-05T08:00:00Z'),
              breakDuration: 1,
            },
          ],
          expectedWorkedHours: () => 8,
        }),
      ),
    ).toEqual([[1, '2025-03-05T17:00:00.000Z', 'auto_check_out']]);
  });

  test('nothing is written while the limit is not exceeded', () => {
    expect(writes(toleranceValues({ now: new Date('2025-03-05T10:00:00Z') }))).toEqual([]);
    expect(writes(toleranceValues({ attendances: [] }))).toEqual([]);
  });

  test('the check-out is at least one second after the check-in', () => {
    expect(
      writes(
        toleranceValues({
          attendances: [
            {
              id: 1,
              employeeId: 10,
              companyId: 1,
              date: '2025-03-05',
              checkIn: new Date('2025-03-05T23:59:00Z'),
              breakDuration: 0,
            },
          ],
          expectedWorkedHours: () => 0,
          now: new Date('2025-03-05T23:59:59Z'),
        }),
      ),
    ).toEqual([[1, '2025-03-05T23:59:01.000Z', 'auto_check_out']]);
  });

  test('the local end of day follows the DST offset', () => {
    // Brussels springs forward on 2026-03-29: 23:59:59 is CEST (21:59:59 UTC).
    expect(
      writes(
        toleranceValues({
          attendances: [
            {
              id: 1,
              employeeId: 10,
              companyId: 1,
              date: '2026-03-29',
              checkIn: new Date('2026-03-28T23:00:00Z'),
              breakDuration: 0,
            },
          ],
          employeeTz: () => 'Europe/Brussels',
          expectedWorkedHours: () => 10,
          now: new Date('2026-03-30T00:00:00Z'),
        }),
      ),
    ).toEqual([[1, '2026-03-29T09:00:00.000Z', 'auto_check_out']]);
  });
});
