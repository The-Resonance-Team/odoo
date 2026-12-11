import { describe, expect, test } from 'bun:test';

import { computeHoursLastMonth, getHoursLastMonthBounds, mergeOvertimeHours } from '../index';
import type { AttendanceDataEntry } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays_attendance/models/hr_employee.py:11-56.
// Odoo case: tests/test_time_rule_pipeline.py
// test_get_attendance_data_worked_hours_and_overtime_hours.

describe('getHoursLastMonthBounds (_compute_hours_last_month, :15-22)', () => {
  test('the month starts at local midnight and ends now', () => {
    const now = new Date('2026-05-20T10:00:00Z');
    const bounds = getHoursLastMonthBounds(now, 'Europe/Brussels');
    expect(bounds.start.toISOString()).toBe('2026-04-30T22:00:00.000Z');
    expect(bounds.end).toEqual(now);
  });

  test('an unset timezone is UTC', () => {
    const now = new Date('2026-05-20T10:00:00Z');
    expect(getHoursLastMonthBounds(now, null).start.toISOString()).toBe('2026-05-01T00:00:00.000Z');
  });
});

describe('computeHoursLastMonth (_compute_hours_last_month, :11-37)', () => {
  test('sums the output hours of the month and zero-fills employees without one', () => {
    const now = new Date('2026-05-20T10:00:00Z');
    const result = computeHoursLastMonth(now, [
      {
        timezone: 'Europe/Brussels',
        employeeIds: [1n, 2n, 3n],
        attendanceRows: [
          // In the window: starts before the end, ends after the local month start.
          {
            employeeId: 1n,
            checkIn: new Date('2026-05-01T00:00:00Z'),
            checkOut: new Date('2026-05-01T01:00:00Z'),
            workedHours: 1,
          },
          {
            employeeId: 1n,
            checkIn: new Date('2026-04-30T21:00:00Z'),
            checkOut: new Date('2026-04-30T23:00:00Z'),
            workedHours: 2,
          },
          // Out of the window: after now, or ending before the month start.
          {
            employeeId: 2n,
            checkIn: new Date('2026-05-21T00:00:00Z'),
            checkOut: new Date('2026-05-21T02:00:00Z'),
            workedHours: 10,
          },
          {
            employeeId: 2n,
            checkIn: new Date('2026-04-01T00:00:00Z'),
            checkOut: new Date('2026-04-02T00:00:00Z'),
            workedHours: 10,
          },
        ],
      },
    ]);
    expect(result.get(1n)).toBe(3);
    expect(result.get(2n)).toBe(0);
    expect(result.get(3n)).toBe(0);
  });

  test('rounds to two decimals, halves to even', () => {
    const now = new Date('2026-05-20T10:00:00Z');
    const result = computeHoursLastMonth(now, [
      {
        timezone: 'UTC',
        employeeIds: [1n, 2n],
        attendanceRows: [
          {
            employeeId: 1n,
            checkIn: new Date('2026-05-02T00:00:00Z'),
            checkOut: new Date('2026-05-02T01:00:00Z'),
            workedHours: 0.125,
          },
          {
            employeeId: 2n,
            checkIn: new Date('2026-05-02T00:00:00Z'),
            checkOut: new Date('2026-05-02T01:00:00Z'),
            workedHours: 0.375,
          },
        ],
      },
    ]);
    expect(result.get(1n)).toBe(0.12);
    expect(result.get(2n)).toBe(0.38);
  });

  test('groups are independent', () => {
    const now = new Date('2026-05-20T10:00:00Z');
    const result = computeHoursLastMonth(now, [
      {
        timezone: 'UTC',
        employeeIds: [1n],
        attendanceRows: [
          {
            employeeId: 1n,
            checkIn: new Date('2026-05-02T00:00:00Z'),
            checkOut: new Date('2026-05-02T01:00:00Z'),
            workedHours: 4,
          },
        ],
      },
      { timezone: 'Asia/Tokyo', employeeIds: [2n], attendanceRows: [] },
    ]);
    expect([...result]).toEqual([
      [1n, 4],
      [2n, 0],
    ]);
  });
});

describe('mergeOvertimeHours (get_attendance_data_by_employee, :39-56)', () => {
  test('overtime rows overwrite overtime_hours and leave other employees alone', () => {
    const data = new Map<bigint, AttendanceDataEntry>([
      [1n, { workedHours: 27 }],
      [2n, { workedHours: 4 }],
    ]);
    const result = mergeOvertimeHours(data, [{ employeeId: 1n, workedHours: 19 }]);
    // The Odoo case: Jan 11h + 16h worked, 19h of time-rule output.
    expect(result.get(1n)).toEqual({ workedHours: 27, overtimeHours: 19 });
    expect(result.get(2n)).toEqual({ workedHours: 4 });
    expect(result.get(2n)?.overtimeHours).toBeUndefined();
    // The input aggregate is not mutated.
    expect(data.get(1n)).toEqual({ workedHours: 27 });
  });

  test('an existing overtime value is replaced and an unknown employee is ignored', () => {
    const data = new Map<bigint, AttendanceDataEntry>([[1n, { workedHours: 8, overtimeHours: 1 }]]);
    const result = mergeOvertimeHours(data, [
      { employeeId: 1n, workedHours: 3 },
      { employeeId: 9n, workedHours: 5 },
    ]);
    expect(result.get(1n)?.overtimeHours).toBe(3);
    expect(result.has(9n)).toBe(false);
  });
});
