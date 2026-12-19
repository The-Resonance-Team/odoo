import { describe, expect, test } from 'bun:test';

import { Intervals } from '@odoo/addon-resource';

import {
  combineWallDateAndTime,
  computeUnusualDays,
  formatFullcalendarBusinessHours,
  getAttendeePeriod,
  getUnusualDays,
  getWorkingDaysForAllAttendees,
  getWorkingHoursForAllAttendees,
  intervalToBusinessHours,
  intervalsToBusinessDays,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_calendar/models/res_partner.py (pinned
// 67611077d3ee)
//   get_working_hours_for_all_attendees :95-116
//   get_working_days_for_all_attendees  :118-135
//   _interval_to_business_hours        :137-202
//   _intervals_to_business_days        :204-217
//   _format_fullcalendar_business_hours :219-240
//   _get_unusual_days                  :242-253

const TZ = 'Europe/Brussels';

/** A wall-clock instant in Brussels. */
const at = (date: string, hour = 0, minute = 0, second = 0, ms = 0): Date =>
  combineWallDateAndTime(date, { hour, minute, second, millisecond: ms }, TZ);

const intervals = (...pairs: [Date, Date][]): Intervals<Date, unknown> =>
  new Intervals<Date, unknown>(pairs.map(([start, stop]) => [start, stop, null] as const));

const PERIOD_START = at('2023-12-04');
const PERIOD_STOP = at('2023-12-08', 23, 59, 59);

describe('formatFullcalendarBusinessHours (_format_fullcalendar_business_hours, :219-240)', () => {
  test('defaults to the dummy whole-week entry', () => {
    expect(formatFullcalendarBusinessHours()).toEqual({
      daysOfWeek: [7],
      startTime: '00:00',
      endTime: '00:00',
    });
  });

  test('carries the weekday, start and end', () => {
    expect(formatFullcalendarBusinessHours(1, '08:00', '12:00')).toEqual({
      daysOfWeek: [1],
      startTime: '08:00',
      endTime: '12:00',
    });
  });
});

describe('getAttendeePeriod (get_working_hours_for_all_attendees, :97-99)', () => {
  test('midnight to 23:59:59 in the user timezone', () => {
    const period = getAttendeePeriod('2023-12-04', '2023-12-08', TZ);
    expect(period.start.toISOString()).toBe('2023-12-03T23:00:00.000Z');
    expect(period.stop.toISOString()).toBe('2023-12-08T22:59:59.000Z');
  });
});

describe('intervalToBusinessHours (_interval_to_business_hours, :137-202)', () => {
  test('no interval greys the whole week', () => {
    expect(intervalToBusinessHours(intervals(), PERIOD_START, PERIOD_STOP, TZ)).toEqual([
      { daysOfWeek: [7], startTime: '00:00', endTime: '00:00' },
    ]);
  });

  test('a same-day interval is one entry', () => {
    expect(
      intervalToBusinessHours(
        intervals([at('2023-12-04', 8), at('2023-12-04', 12)]),
        PERIOD_START,
        PERIOD_STOP,
        TZ,
      ),
    ).toEqual([{ daysOfWeek: [1], startTime: '08:00', endTime: '12:00' }]);
  });

  test('Sunday is FullCalendar weekday 0 and Saturday 6', () => {
    expect(
      intervalToBusinessHours(
        intervals([at('2023-12-10', 10), at('2023-12-10', 12)]),
        at('2023-12-10'),
        at('2023-12-10', 23, 59, 59),
        TZ,
      ),
    ).toEqual([{ daysOfWeek: [0], startTime: '10:00', endTime: '12:00' }]);
    expect(
      intervalToBusinessHours(
        intervals([at('2023-12-09', 10), at('2023-12-09', 12)]),
        at('2023-12-09'),
        at('2023-12-09', 23, 59, 59),
        TZ,
      ),
    ).toEqual([{ daysOfWeek: [6], startTime: '10:00', endTime: '12:00' }]);
  });

  test('intervals outside the period are skipped', () => {
    expect(
      intervalToBusinessHours(
        intervals([at('2023-12-09', 0), at('2023-12-09', 2)]),
        PERIOD_START,
        PERIOD_STOP,
        TZ,
      ),
    ).toEqual([]);
  });

  test('the interval is clamped to the period', () => {
    // Starts Sunday 23:00 and ends Monday 11:00 Brussels.
    expect(
      intervalToBusinessHours(
        intervals([at('2023-12-03', 23), at('2023-12-04', 11)]),
        PERIOD_START,
        PERIOD_STOP,
        TZ,
      ),
    ).toEqual([{ daysOfWeek: [1], startTime: '00:00', endTime: '11:00' }]);
  });

  test('a multi-day interval becomes first day, middle days and last day', () => {
    // Monday 23:00 -> Wednesday 11:00 Brussels.
    expect(
      intervalToBusinessHours(
        intervals([at('2023-12-04', 23), at('2023-12-06', 11)]),
        PERIOD_START,
        PERIOD_STOP,
        TZ,
      ),
    ).toEqual([
      { daysOfWeek: [1], startTime: '23:00', endTime: '23:59' },
      { daysOfWeek: [2], startTime: '00:00', endTime: '23:59' },
      { daysOfWeek: [3], startTime: '00:00', endTime: '11:00' },
    ]);
  });

  test('an end at midnight adds no last-day entry', () => {
    // Monday 23:00 -> Thursday 00:00 Brussels: middle days are Tuesday and Wednesday.
    expect(
      intervalToBusinessHours(
        intervals([at('2023-12-04', 23), at('2023-12-07', 0)]),
        PERIOD_START,
        PERIOD_STOP,
        TZ,
      ),
    ).toEqual([
      { daysOfWeek: [1], startTime: '23:00', endTime: '23:59' },
      { daysOfWeek: [2], startTime: '00:00', endTime: '23:59' },
      { daysOfWeek: [3], startTime: '00:00', endTime: '23:59' },
    ]);
  });
});

describe('intervalsToBusinessDays (_intervals_to_business_days, :204-217)', () => {
  test('every local day of an interval, both ends included', () => {
    const days = intervalsToBusinessDays(
      intervals([at('2023-12-04', 22), at('2023-12-06', 10)]),
      TZ,
    );
    expect([...days].sort()).toEqual(['2023-12-04', '2023-12-05', '2023-12-06']);
  });

  test('a same-day interval adds one day and no interval adds none', () => {
    expect([
      ...intervalsToBusinessDays(intervals([at('2023-12-04', 8), at('2023-12-04', 9)]), TZ),
    ]).toEqual(['2023-12-04']);
    expect([...intervalsToBusinessDays(intervals(), TZ)]).toEqual([]);
  });
});

describe('getUnusualDays (_get_unusual_days, :242-253)', () => {
  test('a day is unusual when it is not a working day', () => {
    const workingDays = new Set(['2023-12-04', '2023-12-06']);
    expect(getUnusualDays(workingDays, PERIOD_START, PERIOD_STOP, TZ)).toEqual({
      '2023-12-04': false,
      '2023-12-05': true,
      '2023-12-06': false,
      '2023-12-07': true,
      '2023-12-08': true,
    });
  });
});

describe('getWorkingHoursForAllAttendees (:95-116)', () => {
  test('the schedule is computed over the period plus one day on each side', () => {
    const calls: [Date, Date][] = [];
    getWorkingHoursForAllAttendees({
      dateFrom: '2023-12-04',
      dateTo: '2023-12-08',
      timeZone: TZ,
      getSchedule: (start, stop) => {
        calls.push([start, stop]);
        return new Map();
      },
    });
    expect(calls.map(([start, stop]) => [start.toISOString(), stop.toISOString()])).toEqual([
      ['2023-12-02T23:00:00.000Z', '2023-12-09T22:59:59.000Z'],
    ]);
  });

  test('the one-day offset keeps the wall time across a DST change', () => {
    const calls: [Date, Date][] = [];
    getWorkingHoursForAllAttendees({
      dateFrom: '2024-03-25',
      dateTo: '2024-03-31',
      timeZone: TZ,
      getSchedule: (start, stop) => {
        calls.push([start, stop]);
        return new Map();
      },
    });
    // Europe/Brussels switches to summer time on 2024-03-31.
    expect(calls.map(([start, stop]) => [start.toISOString(), stop.toISOString()])).toEqual([
      ['2024-03-23T23:00:00.000Z', '2024-04-01T21:59:59.000Z'],
    ]);
  });

  test('no attendee schedule gives no business hours', () => {
    expect(
      getWorkingHoursForAllAttendees({
        dateFrom: '2023-12-04',
        dateTo: '2023-12-08',
        timeZone: TZ,
        getSchedule: () => new Map(),
      }),
    ).toEqual([]);
  });

  test('the common part of every attendee schedule is returned', () => {
    const schedule = new Map([
      [1, intervals([at('2023-12-04', 8), at('2023-12-04', 12)])],
      [2, intervals([at('2023-12-04', 10), at('2023-12-04', 14)])],
    ]);
    expect(
      getWorkingHoursForAllAttendees({
        dateFrom: '2023-12-04',
        dateTo: '2023-12-08',
        timeZone: TZ,
        getSchedule: () => schedule,
      }),
    ).toEqual([{ daysOfWeek: [1], startTime: '10:00', endTime: '12:00' }]);
  });

  test('an empty common schedule greys the whole week', () => {
    const schedule = new Map([[1, intervals()]]);
    expect(
      getWorkingHoursForAllAttendees({
        dateFrom: '2023-12-04',
        dateTo: '2023-12-08',
        timeZone: TZ,
        getSchedule: () => schedule,
      }),
    ).toEqual([{ daysOfWeek: [7], startTime: '00:00', endTime: '00:00' }]);
  });
});

describe('getWorkingDaysForAllAttendees (:118-135)', () => {
  test('the local days of the common schedule', () => {
    const schedule = new Map([
      [1, intervals([at('2023-12-04', 8), at('2023-12-05', 12)])],
      [2, intervals([at('2023-12-04', 10), at('2023-12-06', 9)])],
    ]);
    const days = getWorkingDaysForAllAttendees({
      dateFrom: '2023-12-04',
      dateTo: '2023-12-08',
      timeZone: TZ,
      getSchedule: () => schedule,
    });
    expect([...days].sort()).toEqual(['2023-12-04', '2023-12-05']);
  });

  test('no attendee schedule gives an empty set', () => {
    const days = getWorkingDaysForAllAttendees({
      dateFrom: '2023-12-04',
      dateTo: '2023-12-08',
      timeZone: TZ,
      getSchedule: () => new Map(),
    });
    expect(days.size).toBe(0);
  });
});

describe('computeUnusualDays (_get_unusual_days, :242-253)', () => {
  test('maps the attendee working days over the period', () => {
    const schedule = new Map([
      [
        1,
        intervals(
          [at('2023-12-04', 8), at('2023-12-04', 12)],
          [at('2023-12-06', 8), at('2023-12-06', 12)],
        ),
      ],
    ]);
    expect(
      computeUnusualDays({
        dateFrom: '2023-12-04',
        dateTo: '2023-12-08',
        timeZone: TZ,
        getSchedule: () => schedule,
      }),
    ).toEqual({
      '2023-12-04': false,
      '2023-12-05': true,
      '2023-12-06': false,
      '2023-12-07': true,
      '2023-12-08': true,
    });
  });
});
