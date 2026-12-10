import { describe, expect, test } from 'bun:test';

import {
  Intervals,
  getAttendanceIntervalsDaysData,
  getClosestWorkTime,
  getReferenceHoursPerDay,
  getUnusualDays,
} from '../index';

// Odoo 20 source: odoo-old/addons/resource/models/resource_calendar.py
//   _get_attendance_intervals_days_data :727-777
//   _get_reference_hours_per_day        :779-789
//   _get_closest_work_time              :791-835
//   _get_unusual_days                   :837-873

const at = (iso: string): Date => new Date(iso);
const span = (start: string, stop: string) => [at(start), at(stop), new Set()] as const;
const intervals = (...spans: (readonly [Date, Date, Set<unknown>])[]) => new Intervals(spans);

describe('getReferenceHoursPerDay (_get_reference_hours_per_day, :779-789)', () => {
  test('the base implementation is hours_per_day', () => {
    // hr_work_entry overrides it per day; the resource base does not use the day.
    expect(getReferenceHoursPerDay(8)).toBe(8);
    expect(getReferenceHoursPerDay(0)).toBe(0);
  });
});

describe('getAttendanceIntervalsDaysData (_get_attendance_intervals_days_data, :727-777)', () => {
  test('a fully flexible calendar counts whole days (Odoo test_fully_flexible_work_duration_until_midnight)', () => {
    // test_resource_calendar.py:279-299.
    const options = { hoursPerDay: 0 };
    expect(
      getAttendanceIntervalsDaysData(
        intervals(span('2026-01-05T00:00:00Z', '2026-01-06T00:00:00Z')),
        options,
      ),
    ).toEqual({ days: 1, hours: 24 });
    expect(
      getAttendanceIntervalsDaysData(
        intervals(span('2026-01-05T00:00:00Z', '2026-01-08T00:00:00Z')),
        options,
      ),
    ).toEqual({ days: 3, hours: 72 });
    // An interval ending at midnight does not count the next day.
    expect(
      getAttendanceIntervalsDaysData(
        intervals(span('2026-01-05T00:00:00Z', '2026-01-05T00:00:00Z')),
        options,
      ),
    ).toEqual({ days: 0, hours: 0 });
  });

  test('a day is half when it has at most 3/4 of the reference hours', () => {
    const four = intervals(span('2026-01-05T08:00:00Z', '2026-01-05T12:00:00Z'));
    expect(getAttendanceIntervalsDaysData(four, { hoursPerDay: 8 })).toEqual({
      days: 0.5,
      hours: 4,
    });
    const six = intervals(span('2026-01-05T08:00:00Z', '2026-01-05T14:00:00Z'));
    expect(getAttendanceIntervalsDaysData(six, { hoursPerDay: 8 })).toEqual({
      days: 0.5,
      hours: 6,
    });
    const sixAndHalf = intervals(span('2026-01-05T08:00:00Z', '2026-01-05T14:30:00Z'));
    expect(getAttendanceIntervalsDaysData(sixAndHalf, { hoursPerDay: 8 })).toEqual({
      days: 1,
      hours: 6.5,
    });
  });

  test('duration-based attendances make the day proportional', () => {
    const monday = { dayofweek: '0', durationBased: true, durationHours: 8 };
    const twoLines = [
      { dayofweek: '0', durationBased: true, durationHours: 2 },
      { dayofweek: '0', durationBased: true, durationHours: 4 },
    ];
    const four = intervals(span('2026-01-05T08:00:00Z', '2026-01-05T12:00:00Z'));
    expect(
      getAttendanceIntervalsDaysData(four, { hoursPerDay: 8, durationBasedAttendances: [monday] }),
    ).toEqual({
      days: 0.5,
      hours: 4,
    });
    const three = intervals(span('2026-01-05T08:00:00Z', '2026-01-05T11:00:00Z'));
    expect(
      getAttendanceIntervalsDaysData(three, { hoursPerDay: 8, durationBasedAttendances: twoLines }),
    ).toEqual({
      days: 0.5,
      hours: 3,
    });
  });

  test('an interval spanning midnight is split per day', () => {
    const overnight = intervals(span('2026-01-05T22:00:00Z', '2026-01-06T02:00:00Z'));
    expect(getAttendanceIntervalsDaysData(overnight, { hoursPerDay: 8 })).toEqual({
      days: 1,
      hours: 4,
    });
  });

  test('without a calendar any day with hours counts as one', () => {
    const four = intervals(span('2026-01-05T08:00:00Z', '2026-01-05T12:00:00Z'));
    expect(getAttendanceIntervalsDaysData(four, { hoursPerDay: 8, hasCalendar: false })).toEqual({
      days: 1,
      hours: 4,
    });
  });

  test('the reference hours can be overridden per day', () => {
    const four = intervals(span('2026-01-05T08:00:00Z', '2026-01-05T12:00:00Z'));
    expect(
      getAttendanceIntervalsDaysData(four, { hoursPerDay: 8, referenceHoursPerDay: () => 16 }),
    ).toEqual({ days: 0.5, hours: 4 });
    expect(
      getAttendanceIntervalsDaysData(four, { hoursPerDay: 8, referenceHoursPerDay: () => 4 }),
    ).toEqual({ days: 1, hours: 4 });
  });
});

describe('getClosestWorkTime (_get_closest_work_time, :791-835)', () => {
  // Odoo case: test_resource/tests/test_calendar.py:240-280 (test_closest_time).
  // John's calendar: Tuesday 8-16, Friday 8-13 and 16-23, expressed in UTC here.
  const friday = intervals(
    span('2020-04-03T08:00:00Z', '2020-04-03T13:00:00Z'),
    span('2020-04-03T16:00:00Z', '2020-04-03T23:00:00Z'),
  );
  const thursday = new Intervals<Date>();

  test('an unattended day returns null', () => {
    expect(
      getClosestWorkTime({ dt: at('2020-04-02T07:00:00Z'), workIntervals: thursday }),
    ).toBeNull();
  });

  test('dt outside the search range returns null', () => {
    expect(
      getClosestWorkTime({
        dt: at('2020-04-03T07:00:00Z'),
        workIntervals: friday,
        searchRange: [at('2020-04-03T08:00:00Z'), at('2020-04-03T19:00:00Z')],
      }),
    ).toBeNull();
  });

  test('dt before the first attendance returns its start', () => {
    expect(getClosestWorkTime({ dt: at('2020-04-03T07:00:00Z'), workIntervals: friday })).toEqual(
      at('2020-04-03T08:00:00Z'),
    );
  });

  test('dt after a start returns the closest start', () => {
    expect(getClosestWorkTime({ dt: at('2020-04-03T10:00:00Z'), workIntervals: friday })).toEqual(
      at('2020-04-03T08:00:00Z'),
    );
  });

  test('matchEnd returns the closest end', () => {
    expect(
      getClosestWorkTime({ dt: at('2020-04-03T07:00:00Z'), workIntervals: friday, matchEnd: true }),
    ).toEqual(at('2020-04-03T13:00:00Z'));
    expect(
      getClosestWorkTime({ dt: at('2020-04-03T14:00:00Z'), workIntervals: friday, matchEnd: true }),
    ).toEqual(at('2020-04-03T13:00:00Z'));
    expect(
      getClosestWorkTime({ dt: at('2020-04-03T23:59:59Z'), workIntervals: friday, matchEnd: true }),
    ).toEqual(at('2020-04-03T23:00:00Z'));
  });

  test('midnight returns the first start of the day', () => {
    expect(getClosestWorkTime({ dt: at('2020-04-03T00:00:00Z'), workIntervals: friday })).toEqual(
      at('2020-04-03T08:00:00Z'),
    );
  });
});

describe('getUnusualDays (_get_unusual_days, :837-873)', () => {
  test('a day without work is unusual (Odoo test_public_holiday_calendar_no_company)', () => {
    // test_resource_calendar.py:100-132: a public holiday on Wednesday 2019-05-29.
    const work = intervals(
      span('2019-05-27T00:00:00Z', '2019-05-27T23:00:00Z'),
      span('2019-05-28T00:00:00Z', '2019-05-28T23:00:00Z'),
      span('2019-05-30T00:00:00Z', '2019-05-30T23:00:00Z'),
      span('2019-05-31T00:00:00Z', '2019-05-31T23:00:00Z'),
    );
    expect(
      getUnusualDays({
        start: at('2019-05-27T00:00:00Z'),
        end: at('2019-05-31T23:59:59Z'),
        workIntervals: work,
      }),
    ).toEqual({
      '2019-05-27': false,
      '2019-05-28': false,
      '2019-05-29': true,
      '2019-05-30': false,
      '2019-05-31': false,
    });
  });

  test('only absence leaves make a day unusual (Odoo test_unusual_days_working_time_leave)', () => {
    // test_resource_calendar.py:250-277: Jan 6 and 7 have work, Jan 8 is a
    // holiday; the Jan 7 training is counted as working time so it stays work.
    const work = intervals(
      span('2026-01-06T08:00:00Z', '2026-01-06T12:00:00Z'),
      span('2026-01-07T08:00:00Z', '2026-01-07T12:00:00Z'),
    );
    expect(
      getUnusualDays({
        start: at('2026-01-06T00:00:00Z'),
        end: at('2026-01-08T00:00:00Z'),
        workIntervals: work,
      }),
    ).toEqual({ '2026-01-06': false, '2026-01-07': false, '2026-01-08': true });
  });

  test('for a flexible resource a day with a leave is unusual (Odoo test_flexible_resource_working_time_leave)', () => {
    // test_flexible_resource_calendar.py:198-222.
    const leaves = intervals(
      span('2025-07-29T08:00:00Z', '2025-07-29T17:00:00Z'),
      span('2025-07-31T08:00:00Z', '2025-08-01T17:00:00Z'),
    );
    expect(
      getUnusualDays({
        start: at('2025-07-28T00:00:00Z'),
        end: at('2025-07-31T12:00:00Z'),
        flexibleLeaveIntervals: leaves,
      }),
    ).toEqual({ '2025-07-28': false, '2025-07-29': true, '2025-07-30': false, '2025-07-31': true });
  });

  test('a flexible resource without leave has no unusual day', () => {
    expect(
      getUnusualDays({
        start: at('2025-07-28T00:00:00Z'),
        end: at('2025-07-29T00:00:00Z'),
        flexibleLeaveIntervals: new Intervals<Date>(),
      }),
    ).toEqual({ '2025-07-28': false, '2025-07-29': false });
  });
});
