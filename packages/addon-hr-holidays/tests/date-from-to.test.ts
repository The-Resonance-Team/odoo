import { describe, expect, test } from 'bun:test';

import type { DateFromToInput } from '../index';
import { computeDateFromTo, getHourFromTo } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _compute_date_from_to :727-801, _get_hour_from_to :2862-2896,
//   _to_utc :2850-2860.
// Odoo cases: addons/hr_holidays/tests/test_company_leave.py:100-130
// (date_from 07:00 / date_to 16:00 on the employee schedule) and
// test_holidays_calendar.py:34 (the tour's first-thursday bounds).

const dayHours = (from: number, to: number) => () => [from, to] as const;

const halfDayHours = (day: string, period: string | null) => {
  if (period === 'morning') return [8, 12] as const;
  if (period === 'afternoon') return [12, 16] as const;
  return [8, 16] as const;
};

const base: DateFromToInput = {
  requestUnit: 'day',
  countAs: 'absence',
  requestHourFrom: 0,
  requestHourTo: 0,
  hasEmployee: true,
  getHoursForDate: dayHours(7, 16),
  requestDateFrom: '2020-01-07',
  requestDateTo: '2020-01-09',
  requestDateFromPeriod: null,
  requestDateToPeriod: null,
  tz: 'UTC',
};

describe('computeDateFromTo (_compute_date_from_to, :727-801)', () => {
  test('a day request spans the schedule of its first and last days (test_company_leave)', () => {
    // Odoo case: employee schedule 7:00-16:00, request 2020-01-07..09 in UTC.
    expect(computeDateFromTo(base)).toEqual({
      dateFrom: new Date('2020-01-07T07:00:00Z'),
      dateTo: new Date('2020-01-09T16:00:00Z'),
    });
  });

  test('the bounds are taken in the employee timezone (:735-736)', () => {
    // 08:00-17:00 in Brussels (CEST, +2) on 2030-09-02.
    expect(
      computeDateFromTo({
        ...base,
        getHoursForDate: dayHours(8, 17),
        requestDateFrom: '2030-09-02',
        requestDateTo: '2030-09-02',
        tz: 'Europe/Brussels',
      }),
    ).toEqual({
      dateFrom: new Date('2030-09-02T06:00:00Z'),
      dateTo: new Date('2030-09-02T15:00:00Z'),
    });
  });

  test('a half day keeps the hours of its period (:785-796)', () => {
    const halfDay: DateFromToInput = {
      ...base,
      requestUnit: 'half_day',
      requestDateFrom: '2030-09-02',
      requestDateTo: '2030-09-02',
      requestDateFromPeriod: 'am',
      requestDateToPeriod: 'am',
      getHoursForDate: halfDayHours,
    };
    expect(computeDateFromTo(halfDay)).toEqual({
      dateFrom: new Date('2030-09-02T08:00:00Z'),
      dateTo: new Date('2030-09-02T12:00:00Z'),
    });
  });

  test('a half day from am to pm on one day spans the whole day (:791-793)', () => {
    // from_period != to_period on the same day: day_period is None.
    expect(
      computeDateFromTo({
        ...base,
        requestUnit: 'half_day',
        requestDateFrom: '2030-09-02',
        requestDateTo: '2030-09-02',
        requestDateFromPeriod: 'am',
        requestDateToPeriod: 'pm',
        getHoursForDate: halfDayHours,
      }),
    ).toEqual({
      dateFrom: new Date('2030-09-02T08:00:00Z'),
      dateTo: new Date('2030-09-02T16:00:00Z'),
    });
  });

  test('a request in hours uses its explicit hours (:778-783)', () => {
    expect(
      computeDateFromTo({
        ...base,
        requestUnit: 'hour',
        requestHourFrom: 9,
        requestHourTo: 13,
        requestDateFrom: '2030-09-02',
        requestDateTo: '2030-09-02',
      }),
    ).toEqual({
      dateFrom: new Date('2030-09-02T09:00:00Z'),
      dateTo: new Date('2030-09-02T13:00:00Z'),
    });
  });

  test('unset hours fall back on the schedule (:784-785)', () => {
    expect(
      computeDateFromTo({
        ...base,
        requestUnit: 'hour',
        requestHourFrom: 0,
        requestHourTo: 0,
        requestDateFrom: '2030-09-02',
        requestDateTo: '2030-09-02',
        getHoursForDate: dayHours(8, 16),
      }),
    ).toEqual({
      dateFrom: new Date('2030-09-02T08:00:00Z'),
      dateTo: new Date('2030-09-02T16:00:00Z'),
    });
  });

  test('a working day in hours lasts its planned hours from its start (:2888-2894)', () => {
    // Working time type, single day, no period: hour_to = hour_from + planned.
    expect(
      computeDateFromTo({
        ...base,
        requestUnit: 'hour',
        countAs: 'working_time',
        requestHourFrom: 0,
        requestHourTo: 0,
        requestDateFrom: '2030-09-02',
        requestDateTo: '2030-09-02',
        getHoursForDate: dayHours(8, 17),
        getPlannedHours: () => 6,
      }),
    ).toEqual({
      dateFrom: new Date('2030-09-02T08:00:00Z'),
      dateTo: new Date('2030-09-02T14:00:00Z'),
    });
  });

  test('an hour of 24 is the end of the day (float_to_time, date_utils.py:88-89)', () => {
    expect(
      computeDateFromTo({
        ...base,
        getHoursForDate: dayHours(0, 24),
        requestDateFrom: '2030-09-02',
        requestDateTo: '2030-09-02',
      }).dateTo,
    ).toEqual(new Date('2030-09-02T23:59:59.999Z'));
  });

  test('calendar-days types count the days off as working days (:759, :795-799)', () => {
    const calls: boolean[] = [];
    computeDateFromTo({
      ...base,
      countDaysAsCalendar: true,
      getHoursForDate: (day, period, countNonWorkingDays) => {
        calls.push(countNonWorkingDays);
        return [8, 16];
      },
    });
    expect(calls).toEqual([true, true]);
  });

  test('without request dates both bounds are empty (:764-767)', () => {
    expect(computeDateFromTo({ ...base, requestDateFrom: null, requestDateTo: null })).toEqual({
      dateFrom: null,
      dateTo: null,
    });
  });
});

describe('getHourFromTo (_get_hour_from_to, :2862-2896)', () => {
  test('explicit hours are kept for working time requested in hours (:2878-2881)', () => {
    expect(
      getHourFromTo({
        requestUnit: 'hour',
        countAs: 'working_time',
        requestHourFrom: 9,
        requestHourTo: 13,
        hasEmployee: true,
        getHoursForDate: dayHours(8, 16),
        requestDateFrom: '2030-09-02',
        requestDateTo: '2030-09-02',
      }),
    ).toEqual([9, 13]);
  });

  test('a 24-hour schedule is centered on noon (:2885-2887)', () => {
    expect(
      getHourFromTo({
        requestUnit: 'hour',
        countAs: 'working_time',
        requestHourFrom: 0,
        requestHourTo: 0,
        hasEmployee: true,
        getHoursForDate: dayHours(0, 24),
        requestDateFrom: '2030-09-02',
        requestDateTo: '2030-09-02',
      }),
    ).toEqual([8, 16]);
  });
});
