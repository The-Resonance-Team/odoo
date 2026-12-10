import { describe, expect, test } from 'bun:test';

import {
  checkAttendanceForDate,
  checkDurationHoursRange,
  checkFixedCalendarAttendances,
  checkPreventDateOnExcludedOccurrence,
  checkRecurrencyCount,
  checkRecurrencyInterval,
  checkRecurrencyUntilDate,
  type AttendanceHours,
  type IdentifiedAttendance,
} from '../index';

// Odoo 20 source:
// odoo-old/addons/resource/models/resource_calendar_attendance.py (pinned
// 67611077d3ee): _check_attendance_for_date :102-118,
// _check_attendances_fixed_for_calendar :201-208,
// _check_prevent_date_on_excluded_occurences :266-271 and the SQL constraints
// :71-89. Cases follow odoo-old/addons/resource/tests/.

const date = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month - 1, day));

const timed = (
  hourFrom: number,
  hourTo: number,
  extra: Partial<AttendanceHours> = {},
): AttendanceHours => ({
  hourFrom,
  hourTo,
  durationHours: hourTo - hourFrom,
  durationBased: false,
  ...extra,
});

describe('checkAttendanceForDate (_check_attendance_for_date, :102-118)', () => {
  test('overlapping time based lines', () => {
    // :110: Intervals keep_distinct merges 8-12 and 10-14 into one interval.
    expect(checkAttendanceForDate([timed(8, 12), timed(10, 14)])).toBe(
      'Issue:\nOverlap of attendances',
    );
  });

  test('identical and nested lines overlap', () => {
    expect(checkAttendanceForDate([timed(8, 12), timed(8, 12)])).toBe(
      'Issue:\nOverlap of attendances',
    );
    expect(checkAttendanceForDate([timed(8, 16), timed(12, 14)])).toBe(
      'Issue:\nOverlap of attendances',
    );
  });

  test('touching and disjoint lines do not overlap', () => {
    // keep_distinct does not merge adjacent intervals.
    expect(checkAttendanceForDate([timed(8, 12), timed(12, 16)])).toBeNull();
    expect(checkAttendanceForDate([timed(8, 12), timed(13, 17)])).toBeNull();
  });

  test('an empty interval is discarded like Intervals does', () => {
    expect(checkAttendanceForDate([timed(8, 8)])).toBe('Issue:\nOverlap of attendances');
  });

  test('more than 24 hours', () => {
    // test_collision_duration_adhoc_on_3recurrences (:253-277): 2 + 8 + 1 + 13.1.
    const lines = [
      timed(0, 0, { durationBased: true, durationHours: 2 }),
      timed(0, 0, { durationBased: true, durationHours: 8 }),
      timed(0, 0, { durationBased: true, durationHours: 1 }),
    ];
    expect(
      checkAttendanceForDate([...lines, timed(0, 0, { durationBased: true, durationHours: 13.1 })]),
    ).toBe('Issue:\nTotal duration of attendances cannot exceed 24 hours');
    expect(
      checkAttendanceForDate([...lines, timed(0, 0, { durationBased: true, durationHours: 13 })]),
    ).toBeNull();
  });

  test('duration based and time based lines cannot share a day', () => {
    expect(
      checkAttendanceForDate([
        timed(8, 12),
        timed(0, 0, { durationBased: true, durationHours: 4 }),
      ]),
    ).toBe("Issue:\nYou can't have duration based and time based attendances on the same day");
  });

  test('a date header is formatted, a weekday header kept', () => {
    // :113-117: format_date for a date, the label for a string, "Issue:" otherwise.
    expect(checkAttendanceForDate([timed(8, 12), timed(10, 14)], date(2025, 1, 8))).toBe(
      'Issue on 2025-01-08:\nOverlap of attendances',
    );
    expect(
      checkAttendanceForDate([timed(8, 12), timed(10, 14)], date(2025, 1, 8), {
        formatDate: (value) => value.toLocaleDateString('en-GB'),
      }),
    ).toBe('Issue on 08/01/2025:\nOverlap of attendances');
    expect(checkAttendanceForDate([timed(8, 12), timed(10, 14)], 'Monday')).toBe(
      'Issue on Monday:\nOverlap of attendances',
    );
  });

  test('a valid day has no issue', () => {
    expect(checkAttendanceForDate([timed(8, 12), timed(13, 15)])).toBeNull();
  });
});

describe('checkFixedCalendarAttendances (_check_attendances_fixed_for_calendar, :201-208)', () => {
  const monday = (id: number, hourFrom: number, hourTo: number): IdentifiedAttendance => ({
    id,
    dayofweek: '0',
    ...timed(hourFrom, hourTo),
  });

  test('overlapping lines of a saved weekday', () => {
    // :207: the weekday label is the check date.
    expect(checkFixedCalendarAttendances([monday(1, 8, 12), monday(2, 10, 14)], new Set([1]))).toBe(
      'Issue on Monday:\nOverlap of attendances',
    );
  });

  test('a weekday without a saved line is skipped', () => {
    // :205-206: ids_to_check.isdisjoint(attendances.ids).
    expect(
      checkFixedCalendarAttendances([monday(1, 8, 12), monday(2, 10, 14)], new Set([3])),
    ).toBeNull();
  });

  test('different weekdays do not collide', () => {
    const tuesday: IdentifiedAttendance = { id: 2, dayofweek: '1', ...timed(8, 12) };
    expect(checkFixedCalendarAttendances([monday(1, 8, 12), tuesday], new Set([1]))).toBeNull();
  });

  test('touching lines are valid', () => {
    expect(
      checkFixedCalendarAttendances([monday(1, 8, 12), monday(2, 12, 16)], new Set([1])),
    ).toBeNull();
  });

  test('four 8 hour lines exceed a day', () => {
    const duration = (id: number): IdentifiedAttendance => ({
      id,
      dayofweek: '0',
      ...timed(0, 0, { durationBased: true, durationHours: 8 }),
    });
    expect(
      checkFixedCalendarAttendances(
        [duration(1), duration(2), duration(3), duration(4)],
        new Set([1]),
      ),
    ).toBe('Issue on Monday:\nTotal duration of attendances cannot exceed 24 hours');
  });
});

describe('checkPreventDateOnExcludedOccurrence (:266-271)', () => {
  test('a date excluded by its recurrence is refused', () => {
    expect(
      checkPreventDateOnExcludedOccurrence({
        date: date(2025, 1, 5),
        recurrencyExcludedOccurrences: ['2025-01-01', '2025-01-05'],
      }),
    ).toBe(
      'This date is excluded of the recurrency, to start a new one on this date you should create it from scratch',
    );
  });

  test('another date or no date is valid', () => {
    expect(
      checkPreventDateOnExcludedOccurrence({
        date: date(2025, 1, 6),
        recurrencyExcludedOccurrences: ['2025-01-05'],
      }),
    ).toBeNull();
    expect(
      checkPreventDateOnExcludedOccurrence({
        date: null,
        recurrencyExcludedOccurrences: ['2025-01-05'],
      }),
    ).toBeNull();
  });
});

describe('SQL constraints (:71-89)', () => {
  test('recurrency interval', () => {
    // :71-74: recurrency IS NOT TRUE OR recurrency_interval >= 1.
    expect(checkRecurrencyInterval(true, 1)).toBeNull();
    expect(checkRecurrencyInterval(true, 0)).toBe(
      'The recurrency interval should be greater than 0',
    );
    expect(checkRecurrencyInterval(false, 0)).toBeNull();
    expect(checkRecurrencyInterval(true, null)).toBeNull(); // SQL NULL passes
  });

  test('duration hours', () => {
    // :76-79: duration_hours > 0 AND duration_hours <= 24.
    expect(checkDurationHoursRange(8)).toBeNull();
    expect(checkDurationHoursRange(24)).toBeNull();
    expect(checkDurationHoursRange(0)).toBe(
      'The attendance should have a duration between 0 and 24 hours',
    );
    expect(checkDurationHoursRange(24.5)).toBe(
      'The attendance should have a duration between 0 and 24 hours',
    );
    expect(checkDurationHoursRange(null)).toBeNull();
  });

  test('recurrency count', () => {
    // :81-84: recurrency IS NOT TRUE OR end type != times OR count > 0.
    expect(checkRecurrencyCount(true, 'times', 1)).toBeNull();
    expect(checkRecurrencyCount(true, 'times', 0)).toBe(
      'The recurrency count should be greater than 0',
    );
    expect(checkRecurrencyCount(true, 'date', 0)).toBeNull();
    expect(checkRecurrencyCount(true, 'times', null)).toBeNull();
    expect(checkRecurrencyCount(false, 'times', 0)).toBeNull();
  });

  test('recurrency until', () => {
    // :86-89: recurrency IS NOT TRUE OR recurrency_until >= date.
    expect(checkRecurrencyUntilDate(true, date(2025, 1, 10), date(2025, 1, 5))).toBeNull();
    expect(checkRecurrencyUntilDate(true, date(2025, 1, 5), date(2025, 1, 5))).toBeNull();
    expect(checkRecurrencyUntilDate(true, date(2025, 1, 1), date(2025, 1, 5))).toBe(
      'A recurrency should finish after the first occurence',
    );
    expect(checkRecurrencyUntilDate(false, date(2025, 1, 1), date(2025, 1, 5))).toBeNull();
  });
});
