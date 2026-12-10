import { describe, expect, test } from 'bun:test';
import {
  computeColor,
  computeDate,
  computeDayOfDate,
  computeDisplayName,
} from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_attendance/models/hr_attendance.py
// (pinned 67611077d3ee). Cases cite the Odoo test when one exists.

// Odoo 20 source: odoo-old/addons/hr_attendance/models/hr_attendance.py
// (pinned 67611077d3ee). Cases cite the Odoo test when one exists.

describe('day of date', () => {
  // _compute_day_of_date (:115-120).
  test('the selection is the weekday string', () => {
    expect(computeDayOfDate('2024-02-05')).toBe('0'); // Monday
    expect(computeDayOfDate('2024-02-11')).toBe('6'); // Sunday
  });

  test('an unset date stays unset', () => {
    expect(computeDayOfDate(null)).toBeNull();
  });
});

describe('date', () => {
  const now = new Date('2024-02-05T12:00:00Z');

  // _compute_date (:123-129). Odoo case: test_hours_today
  // (tests/test_hr_attendance_process.py:111-132) uses Europe/Brussels.
  test('the day is the check-in day in the employee timezone', () => {
    // 22:00 in Brussels on 2019-03-01 is 21:00 UTC.
    expect(
      computeDate({
        checkIn: new Date('2019-03-01T21:00:00Z'),
        employeeTz: 'Europe/Brussels',
        now,
      }),
    ).toBe('2019-03-01');
    // 23:30 UTC is already the next day in Brussels.
    expect(
      computeDate({
        checkIn: new Date('2019-03-01T23:30:00Z'),
        employeeTz: 'Europe/Brussels',
        now,
      }),
    ).toBe('2019-03-02');
  });

  test('a check-in is read in its own timezone, not the server one', () => {
    expect(
      computeDate({ checkIn: new Date('2024-02-05T20:00:00Z'), employeeTz: 'Asia/Tokyo', now }),
    ).toBe('2024-02-06');
    expect(
      computeDate({
        checkIn: new Date('2024-02-05T20:00:00Z'),
        employeeTz: 'America/New_York',
        now,
      }),
    ).toBe('2024-02-05');
  });

  test('without an employee or check-in the precompute fallback is today', () => {
    expect(computeDate({ checkIn: null, employeeTz: 'Europe/Brussels', now })).toBe('2024-02-05');
    expect(computeDate({ checkIn: new Date('2019-03-01T21:00:00Z'), employeeTz: null, now })).toBe(
      '2024-02-05',
    );
  });
});

describe('color', () => {
  const checkIn = new Date('2024-01-01T08:00:00Z');
  const checkOut = new Date('2024-01-02T01:00:00Z');
  const now = new Date('2024-01-02T12:00:00Z');

  // _compute_color (:131-136). Odoo's color assertions are commented out
  // (tests/test_hr_attendance_process.py:295-306): cases derive from source.
  test('a closed attendance is red past 16 hours or when technical', () => {
    expect(computeColor({ checkIn, checkOut, workedHours: 17, outMode: 'manual', now })).toBe(1);
    expect(computeColor({ checkIn, checkOut, workedHours: 16, outMode: 'technical', now })).toBe(1);
    expect(computeColor({ checkIn, checkOut, workedHours: 16, outMode: 'manual', now })).toBe(0);
  });

  test('an open attendance is red once its check-in is older than a day', () => {
    expect(computeColor({ checkIn, checkOut: null, workedHours: null, outMode: null, now })).toBe(
      1,
    );
    expect(
      computeColor({
        checkIn: new Date('2024-01-02T08:00:00Z'),
        checkOut: null,
        workedHours: null,
        outMode: null,
        now,
      }),
    ).toBe(10);
  });

  test('exactly one day old is not yet red', () => {
    expect(
      computeColor({
        checkIn: new Date(now.getTime() - 86_400_000),
        checkOut: null,
        workedHours: null,
        outMode: null,
        now,
      }),
    ).toBe(10);
  });
});

describe('display name', () => {
  const checkOut = new Date('2024-02-05T09:00:00Z');
  const base = {
    workEntryTypeDisplayCode: null as string | null,
    workEntryTypeName: null as string | null,
    checkOut: checkOut as Date | null,
    workedHours: 1 as number | null,
    sourceStale: false,
  };

  // _compute_display_name (:139-150). Odoo case: test_time_format_attendance
  // (tests/test_hr_attendance_constraints.py:105-114) expects "A - 1h".
  test('a closed attendance shows the time type and duration', () => {
    expect(
      computeDisplayName({
        ...base,
        workEntryTypeDisplayCode: 'A',
        workEntryTypeName: 'Attendance',
      }),
    ).toBe('A - 1h');
  });

  test('the display code wins over the name', () => {
    expect(
      computeDisplayName({
        ...base,
        workEntryTypeDisplayCode: 'A',
        workEntryTypeName: 'Attendance',
      }),
    ).toBe('A - 1h');
    expect(computeDisplayName({ ...base, workEntryTypeName: 'Attendance' })).toBe(
      'Attendance - 1h',
    );
  });

  test('without a time type only the duration is shown', () => {
    expect(computeDisplayName(base)).toBe('1h');
  });

  test('minutes are shown when nonzero', () => {
    expect(computeDisplayName({ ...base, workedHours: 1.5 })).toBe('1h 30m');
    expect(computeDisplayName({ ...base, workedHours: 8 })).toBe('8h');
  });

  test('an open attendance is in progress', () => {
    expect(computeDisplayName({ ...base, checkOut: null, workedHours: null })).toBe('In Progress');
    expect(computeDisplayName({ ...base, checkOut: null, workEntryTypeDisplayCode: 'A' })).toBe(
      'A',
    );
  });

  test('stale time-rule outputs are prefixed', () => {
    expect(computeDisplayName({ ...base, sourceStale: true })).toBe('⚠ 1h');
  });

  test('minutes round half to even like Python', () => {
    // worked_hours * 60 is 0.5, 1.5 and 2.5 minutes.
    expect(computeDisplayName({ ...base, workedHours: 0.5 / 60 })).toBe('0h');
    expect(computeDisplayName({ ...base, workedHours: 1.5 / 60 })).toBe('0h 2m');
    expect(computeDisplayName({ ...base, workedHours: 2.5 / 60 })).toBe('0h 2m');
  });
});
