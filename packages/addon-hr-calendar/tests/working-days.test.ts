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
