import { describe, expect, test } from 'bun:test';

import type { LeaveDurationInput } from '../index';
import { computeLeaveDuration, getLeaveDurations } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _get_durations :903-1131, _compute_duration :1133-1142.
// Odoo cases: addons/hr_holidays/tests/test_hr_work_entry_type.py:169-330
// (calendar days with and without public holidays, working days),
// test_leave_requests.py:723-955 (hours on schedules and flexible calendars).

function leave(overrides: Partial<LeaveDurationInput>): LeaveDurationInput {
  return {
    id: 1n,
    dateFrom: new Date('2024-06-01T08:00:00Z'),
    dateTo: new Date('2024-06-07T16:00:00Z'),
    requestDateFrom: '2024-06-01',
    requestDateTo: '2024-06-07',
    requestDateFromPeriod: null,
    requestDateToPeriod: null,
    requestHourFrom: 8,
    requestHourTo: 17,
    requestUnit: 'day',
    countDaysAs: 'working',
    countAs: 'absence',
    includePublicHolidaysInDuration: false,
    hasSourceLeave: false,
    isTimeRuleTrimmed: false,
    employeeId: 10n,
    companyId: 1n,
    calendarId: 20n,
    hasCalendar: true,
    calendarHoursPerDay: 8,
    calendarIsFlexible: false,
    calendarIsFullyFlexible: false,
    employeeCalendarHoursPerDay: 8,
    dayHours: [8, 16],
    employeeTz: 'UTC',
    workTimePerDay: [],
    workDaysData: { days: 0, hours: 0 },
    publicHolidays: [],
    ...overrides,
  };
}

const holiday = (dateFrom: Date, dateTo: Date) => ({
  dateFrom,
  dateTo,
  calendarId: null,
  companyId: 1n,
});

describe('getLeaveDurations (_get_durations, :903-1131)', () => {
  test('calendar days exclude public holidays (test_calendar_duration_excluding_public_holidays)', () => {
    // Odoo case: 2024-06-01..07, one 8h day, a public holiday on June 3 -> (6, 48).
    const result = getLeaveDurations([
      leave({
        countDaysAs: 'calendar',
        publicHolidays: [
          holiday(new Date('2024-06-03T00:00:00Z'), new Date('2024-06-03T23:59:59Z')),
        ],
      }),
    ]);
    // hours = ceil(152h - 23:59:59 over 24h) = 6 days; 6 * 8h.
    expect(result.get(1n)).toEqual({ days: 6, hours: 48 });
  });

  test('calendar days include public holidays when the type asks for it (test_calendar_duration_including_public_holidays)', () => {
    const result = getLeaveDurations([
      leave({
        countDaysAs: 'calendar',
        includePublicHolidaysInDuration: true,
        publicHolidays: [
          holiday(new Date('2024-06-03T00:00:00Z'), new Date('2024-06-03T23:59:59Z')),
        ],
      }),
    ]);
    expect(result.get(1n)).toEqual({ days: 7, hours: 56 });
  });

  test('working days count the schedule days (test_count_days_as_working_days)', () => {
    // Odoo case: one week, 5 working days of 8h -> (5, 40).
    const result = getLeaveDurations([
      leave({
        workTimePerDay: [
          ['2024-06-03', 8],
          ['2024-06-04', 8],
          ['2024-06-05', 8],
          ['2024-06-06', 8],
          ['2024-06-07', 8],
        ],
        workDaysData: { days: 5, hours: 40 },
      }),
    ]);
    expect(result.get(1n)).toEqual({ days: 5, hours: 40 });
  });

  test('an hourly calendar-days request counts the weekend around a public holiday (UTC employee)', () => {
    // Odoo case test_calendar_duration_hours_public_holidays_and_weekend:
    // Thursday to Monday, public holiday on Friday -> (4, 32).
    const result = getLeaveDurations([
      leave({
        requestUnit: 'hour',
        countDaysAs: 'calendar',
        requestDateFrom: '2024-05-02',
        requestDateTo: '2024-05-06',
        requestHourFrom: 8,
        requestHourTo: 17,
        dateFrom: new Date('2024-05-02T08:00:00Z'),
        dateTo: new Date('2024-05-06T17:00:00Z'),
        workTimePerDay: [
          ['2024-05-02', 8],
          ['2024-05-03', 8],
          ['2024-05-06', 8],
        ],
        workDaysData: { days: 2, hours: 16 },
        publicHolidays: [
          holiday(new Date('2024-05-03T00:00:00Z'), new Date('2024-05-03T23:59:59Z')),
        ],
      }),
    ]);
    expect(result.get(1n)).toEqual({ days: 4, hours: 32 });
  });

  test('the same weekend case reads the public holiday in the employee timezone (Tokyo)', () => {
    // Odoo case: Saturday morning 8-12 in Tokyo, a Friday (UTC) holiday -> (0.5, 4).
    const result = getLeaveDurations([
      leave({
        requestUnit: 'hour',
        countDaysAs: 'calendar',
        requestDateFrom: '2024-05-11',
        requestDateTo: '2024-05-11',
        requestHourFrom: 8,
        requestHourTo: 12,
        dateFrom: new Date('2024-05-10T23:00:00Z'),
        dateTo: new Date('2024-05-11T03:00:00Z'),
        employeeTz: 'Asia/Tokyo',
        workTimePerDay: [],
        workDaysData: { days: 0, hours: 0 },
        publicHolidays: [
          holiday(new Date('2024-05-03T00:00:00Z'), new Date('2024-05-03T23:59:59Z')),
        ],
      }),
    ]);
    expect(result.get(1n)).toEqual({ days: 0.5, hours: 4 });
  });

  test('without an employee the company calendar counts the hours (test_calendar_duration_without_employee)', () => {
    const result = getLeaveDurations([
      leave({
        requestUnit: 'hour',
        employeeId: null,
        dateFrom: new Date('2024-06-03T08:00:00Z'),
        dateTo: new Date('2024-06-03T12:00:00Z'),
        todayHours: 8,
        workHoursCount: 4,
      }),
    ]);
    expect(result.get(1n)).toEqual({ days: 0.5, hours: 4 });
  });

  test('a fully flexible calendar counts the real length of the day (test_number_of_hours_flexible_calendar, leave0)', () => {
    // Odoo case: 2019-12-09, fully flexible, 24h -> number_of_hours 24.
    const result = getLeaveDurations([
      leave({
        requestUnit: 'hour',
        requestDateFrom: '2019-12-09',
        requestDateTo: '2019-12-09',
        dateFrom: new Date('2019-12-09T00:00:00Z'),
        dateTo: new Date('2019-12-10T00:00:00Z'),
        calendarIsFullyFlexible: true,
      }),
    ]);
    expect(result.get(1n)).toEqual({ days: 1, hours: 24 });
  });

  test('a flexible calendar over several days uses the worked days (test_number_of_hours_flexible_calendar, leave1)', () => {
    // Odoo case: a whole week on a 40h flexible calendar -> number_of_hours 40.
    const result = getLeaveDurations([
      leave({
        requestUnit: 'hour',
        requestDateFrom: '2019-12-16',
        requestDateTo: '2019-12-20',
        dateFrom: new Date('2019-12-16T08:00:00Z'),
        dateTo: new Date('2019-12-20T16:00:00Z'),
        calendarIsFlexible: true,
        workDaysData: { days: 5, hours: 40 },
      }),
    ]);
    expect(result.get(1n)).toEqual({ days: 5, hours: 40 });
  });

  test('a half-day request is rounded to half days (:1114-1115)', () => {
    const result = getLeaveDurations([
      leave({
        requestUnit: 'half_day',
        workDaysData: { days: 0.3, hours: 2 },
      }),
    ]);
    expect(result.get(1n)).toEqual({ days: 0.5, hours: 2 });
  });

  test('a day request counts its working days and hours (:1109-1111)', () => {
    // The day branch reads _list_work_time_per_day, not the work-days batch.
    const result = getLeaveDurations([
      leave({
        workTimePerDay: [
          ['2024-06-03', 8],
          ['2024-06-04', 4],
        ],
        workDaysData: { days: 99, hours: 99 },
      }),
    ]);
    expect(result.get(1n)).toEqual({ days: 2, hours: 12 });
  });

  test('working time outside the schedule still counts its days (:1102-1107)', () => {
    const result = getLeaveDurations([
      leave({
        countAs: 'working_time',
        requestDateFrom: '2024-06-03',
        requestDateTo: '2024-06-05',
        workTimePerDay: [],
        workDaysData: { days: 0, hours: 0 },
      }),
    ]);
    expect(result.get(1n)).toEqual({ days: 3, hours: 24 });
  });

  test('hours planned on the clock follow the dates (plans_hours_on_the_clock, :1292-1306)', () => {
    const result = getLeaveDurations([
      leave({
        requestUnit: 'hour',
        countAs: 'working_time',
        requestDateFrom: '2019-12-25',
        requestDateTo: '2019-12-25',
        dateFrom: new Date('2019-12-25T07:00:00Z'),
        dateTo: new Date('2019-12-25T09:30:00Z'),
        workDaysData: { days: 1, hours: 2 },
      }),
    ]);
    expect(result.get(1n)).toEqual({ days: 1, hours: 2.5 });
  });

  test('a request without dates or calendar has no duration (:981-983)', () => {
    expect(
      getLeaveDurations([
        leave({ dateFrom: null }),
        leave({ id: 2n, hasCalendar: false, employeeId: null }),
      ]).get(2n),
    ).toEqual({ days: 0, hours: 0 });
  });
});

describe('computeLeaveDuration (_compute_duration, :1133-1142)', () => {
  test('a value equal at two decimals is kept', () => {
    // float_compare(1.004, 1.0, precision_digits=2) == 0.
    expect(
      computeLeaveDuration({
        numberOfDays: 1.004,
        numberOfHours: 8,
        duration: { days: 1, hours: 8 },
      }),
    ).toEqual({ days: 1.004, hours: 8 });
  });

  test('a different value is written', () => {
    expect(
      computeLeaveDuration({
        numberOfDays: 1,
        numberOfHours: 8,
        duration: { days: 2, hours: 16 },
      }),
    ).toEqual({ days: 2, hours: 16 });
  });
});
