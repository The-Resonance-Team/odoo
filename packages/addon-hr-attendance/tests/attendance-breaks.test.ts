import { describe, expect, test } from 'bun:test';
import { getBreakDurationWithinPeriod, getLocalizedTimes } from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_attendance/models/hr_attendance.py
// (pinned 67611077d3ee) and odoo-old/addons/hr_attendance/tests/.

describe('localized times', () => {
  // _get_localized_times (:691-703). Odoo case: test_hours_today
  // (tests/test_hr_attendance_process.py:111-132) reads Brussels wall clocks.
  test('the times are the employee wall clock', () => {
    const [start, end] = getLocalizedTimes({
      checkIn: new Date('2019-03-01T21:00:00Z'),
      checkOut: new Date('2019-03-02T01:00:00Z'),
      tz: 'Europe/Brussels',
    });
    // 21:00 UTC is 22:00 in Brussels; 01:00 UTC is 02:00.
    expect(start.toISOString()).toBe('2019-03-01T22:00:00.000Z');
    expect(end.toISOString()).toBe('2019-03-02T02:00:00.000Z');
  });
});

describe('break duration within a period', () => {
  // _get_break_duration_within_period (:705-731). Odoo cases:
  // test_hours_today_splits_break_proportionally_across_cross_midnight_attendance
  // (tests/test_hr_attendance_process.py:198-213) and
  // test_hours_today_keeps_full_break_before_midnight_checkout (:215-226).
  test('a full period takes the whole break', () => {
    expect(
      getBreakDurationWithinPeriod({
        attendances: [
          {
            checkIn: new Date('2024-01-01T08:00:00Z'),
            checkOut: new Date('2024-01-01T17:00:00Z'),
            breakDuration: 1,
            tz: 'UTC',
          },
        ],
        start: new Date('2024-01-01T08:00:00Z'),
        stop: new Date('2024-01-01T17:00:00Z'),
      }),
    ).toBe(1);
  });

  test('a partial period prorates the break', () => {
    // Half of a 9-hour attendance holds half of the 1-hour break.
    expect(
      getBreakDurationWithinPeriod({
        attendances: [
          {
            checkIn: new Date('2024-01-01T08:00:00Z'),
            checkOut: new Date('2024-01-01T17:00:00Z'),
            breakDuration: 1,
            tz: 'UTC',
          },
        ],
        start: new Date('2024-01-01T08:00:00Z'),
        stop: new Date('2024-01-01T12:30:00Z'),
      }),
    ).toBe(0.5);
  });

  test('the cross-midnight break is split at midnight', () => {
    // 20:00 to 02:00 with a 3-hour break: the 00:00-03:00 period holds 2 of
    // the 6 hours, so 1 hour of break.
    expect(
      getBreakDurationWithinPeriod({
        attendances: [
          {
            checkIn: new Date('2024-01-01T20:00:00Z'),
            checkOut: new Date('2024-01-02T02:00:00Z'),
            breakDuration: 3,
            tz: 'UTC',
          },
        ],
        start: new Date('2024-01-02T00:00:00Z'),
        stop: new Date('2024-01-02T03:00:00Z'),
      }),
    ).toBe(1);
  });

  test('a period ending before the check-out keeps its share only', () => {
    // 22:00 to midnight with a 2-hour break: 22:00-23:00 is half the
    // attendance, so half the break; the Odoo case expects 0 worked hours.
    expect(
      getBreakDurationWithinPeriod({
        attendances: [
          {
            checkIn: new Date('2024-01-01T22:00:00Z'),
            checkOut: new Date('2024-01-02T00:00:00Z'),
            breakDuration: 2,
            tz: 'UTC',
          },
        ],
        start: new Date('2024-01-01T00:00:00Z'),
        stop: new Date('2024-01-01T23:00:00Z'),
      }),
    ).toBe(1);
  });

  test('attendances without a break add nothing', () => {
    expect(
      getBreakDurationWithinPeriod({
        attendances: [
          {
            checkIn: new Date('2024-01-01T08:00:00Z'),
            checkOut: new Date('2024-01-01T17:00:00Z'),
            breakDuration: 0,
            tz: 'UTC',
          },
        ],
        start: new Date('2024-01-01T08:00:00Z'),
        stop: new Date('2024-01-01T17:00:00Z'),
      }),
    ).toBe(0);
  });

  test('a period outside the attendance takes nothing', () => {
    expect(
      getBreakDurationWithinPeriod({
        attendances: [
          {
            checkIn: new Date('2024-01-01T08:00:00Z'),
            checkOut: new Date('2024-01-01T17:00:00Z'),
            breakDuration: 1,
            tz: 'UTC',
          },
        ],
        start: new Date('2024-01-02T00:00:00Z'),
        stop: new Date('2024-01-02T08:00:00Z'),
      }),
    ).toBe(0);
  });

  test('adjacent attendances stay distinct', () => {
    // keep_distinct=True: adjacent intervals are not merged, so both breaks
    // are prorated separately (a merge would keep one payload only).
    expect(
      getBreakDurationWithinPeriod({
        attendances: [
          {
            checkIn: new Date('2024-01-01T08:00:00Z'),
            checkOut: new Date('2024-01-01T12:00:00Z'),
            breakDuration: 1,
            tz: 'UTC',
          },
          {
            checkIn: new Date('2024-01-01T12:00:00Z'),
            checkOut: new Date('2024-01-01T17:00:00Z'),
            breakDuration: 1,
            tz: 'UTC',
          },
        ],
        start: new Date('2024-01-01T08:00:00Z'),
        stop: new Date('2024-01-01T17:00:00Z'),
      }),
    ).toBe(2);
  });
});
