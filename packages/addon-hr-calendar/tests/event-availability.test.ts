import { describe, expect, test } from 'bun:test';

import { Intervals } from '@odoo/addon-resource';

import {
  checkEmployeesAvailabilityForEvent,
  combineWallDateAndTime,
  computeUnavailablePartnerIds,
  formatUnusualDaysPeriod,
  getEventsIntervals,
  getEventsOverallBounds,
  isCompleteEvent,
  usesPartnerUnusualDays,
} from '../index';
import type { CalendarEventRef, CompleteCalendarEvent } from '../index';

// Odoo 20 source: odoo-old/addons/hr_calendar/models/calendar_event.py (pinned
// 67611077d3ee)
//   _compute_unavailable_partner_ids    :15-31
//   get_unusual_days                   :33-50
//   _get_events_interval               :52-89
//   _check_employees_availability_for_event :91-97

const TZ = 'Europe/Brussels';

const at = (date: string, hour = 0, minute = 0, second = 0, ms = 0): Date =>
  combineWallDateAndTime(date, { hour, minute, second, millisecond: ms }, TZ);

const intervals = (...pairs: [Date, Date][]): Intervals<Date, unknown> =>
  new Intervals<Date, unknown>(pairs.map(([start, stop]) => [start, stop, null] as const));

const event = (overrides: Partial<CalendarEventRef>): CalendarEventRef => ({
  id: 1,
  start: new Date('2023-12-04T08:00:00Z'),
  stop: new Date('2023-12-04T10:00:00Z'),
  allday: false,
  startDate: null,
  stopDate: null,
  partnerIds: [1],
  ...overrides,
});

const complete = (overrides: Partial<CalendarEventRef>): CompleteCalendarEvent =>
  event(overrides) as CompleteCalendarEvent;

const iso = (value: Intervals<Date, unknown>): [string, string][] =>
  [...value].map(([start, stop]) => [start.toISOString(), stop.toISOString()]);

describe('isCompleteEvent (complete_events filter, :18-19)', () => {
  test('needs both datetimes, a positive span and an attendee', () => {
    expect(isCompleteEvent(event({}))).toBe(true);
    expect(isCompleteEvent(event({ start: null }))).toBe(false);
    expect(isCompleteEvent(event({ stop: null }))).toBe(false);
    expect(isCompleteEvent(event({ partnerIds: [] }))).toBe(false);
    expect(isCompleteEvent(event({ stop: new Date('2023-12-04T08:00:00Z') }))).toBe(false);
    expect(isCompleteEvent(event({ stop: new Date('2023-12-04T08:00:00Z'), allday: true }))).toBe(
      true,
    );
    expect(isCompleteEvent(event({ stop: new Date('2023-12-04T07:00:00Z'), allday: true }))).toBe(
      false,
    );
  });
});

describe('getEventsOverallBounds (_get_events_interval, :61-62)', () => {
  test('the earliest start and latest stop as company-timezone days', () => {
    const bounds = getEventsOverallBounds(
      [
        complete({}),
        complete({
          id: 2,
          start: new Date('2023-12-05T06:00:00Z'),
          stop: new Date('2023-12-05T08:00:00Z'),
        }),
      ],
      TZ,
    );
    expect(bounds.start.toISOString()).toBe('2023-12-03T23:00:00.000Z');
    expect(bounds.stop.toISOString()).toBe('2023-12-05T22:59:59.000Z');
  });
});

describe('getEventsIntervals (_get_events_interval, :52-89)', () => {
  const globalInterval = intervals(
    [at('2023-12-04', 8), at('2023-12-04', 16)],
    [at('2023-12-05', 8), at('2023-12-05', 16)],
  );

  test('a timed event is its start/stop span', () => {
    const result = getEventsIntervals([complete({})], globalInterval, TZ);
    expect(iso(result.get(1)!)).toEqual([['2023-12-04T08:00:00.000Z', '2023-12-04T10:00:00.000Z']]);
  });

  test('an all-day event is its day intersected with the company work intervals', () => {
    const result = getEventsIntervals(
      [complete({ allday: true, startDate: '2023-12-04', stopDate: '2023-12-04' })],
      globalInterval,
      TZ,
    );
    expect(iso(result.get(1)!)).toEqual([['2023-12-04T07:00:00.000Z', '2023-12-04T15:00:00.000Z']]);
  });

  test('an all-day event spanning several work days keeps every day', () => {
    const result = getEventsIntervals(
      [
        complete({
          allday: true,
          stop: new Date('2023-12-05T18:00:00Z'),
          startDate: '2023-12-04',
          stopDate: '2023-12-05',
        }),
      ],
      globalInterval,
      TZ,
    );
    expect(iso(result.get(1)!)).toEqual([
      ['2023-12-04T07:00:00.000Z', '2023-12-04T15:00:00.000Z'],
      ['2023-12-05T07:00:00.000Z', '2023-12-05T15:00:00.000Z'],
    ]);
  });

  test('an all-day event on a day the company is closed is empty', () => {
    const result = getEventsIntervals(
      [
        complete({
          allday: true,
          start: new Date('2023-12-09T08:00:00Z'),
          stop: new Date('2023-12-10T18:00:00Z'),
          startDate: '2023-12-09',
          stopDate: '2023-12-10',
        }),
      ],
      globalInterval,
      TZ,
    );
    expect(result.get(1)!.isEmpty).toBe(true);
  });

  test('an all-day event without dates raises like Odoo', () => {
    expect(() => getEventsIntervals([complete({ allday: true })], globalInterval, TZ)).toThrow();
  });
});

describe('checkEmployeesAvailabilityForEvent (:91-97)', () => {
  const eventInterval = intervals([
    new Date('2023-12-04T08:00:00Z'),
    new Date('2023-12-04T10:00:00Z'),
  ]);

  test('a partner is unavailable when their schedule does not cover the event', () => {
    const scheduleByPartner = new Map([
      [1, intervals([new Date('2023-12-04T07:00:00Z'), new Date('2023-12-04T11:00:00Z')])],
      [2, intervals([new Date('2023-12-04T07:00:00Z'), new Date('2023-12-04T09:00:00Z')])],
    ]);
    expect([...checkEmployeesAvailabilityForEvent(scheduleByPartner, eventInterval)]).toEqual([2]);
  });

  test('partners without a schedule are not considered', () => {
    expect(checkEmployeesAvailabilityForEvent(new Map(), eventInterval).size).toBe(0);
  });
});

describe('computeUnavailablePartnerIds (_compute_unavailable_partner_ids, :15-31)', () => {
  test('checks each complete event over its interval', () => {
    const companyCalls: [string, string][] = [];
    const scheduleCalls: [readonly number[], string, string, boolean][] = [];
    const result = computeUnavailablePartnerIds({
      events: [event({}), event({ id: 2, partnerIds: [] })],
      companyTimeZone: TZ,
      getCompanyWorkIntervals: (start, stop) => {
        companyCalls.push([start.toISOString(), stop.toISOString()]);
        return intervals([at('2023-12-04', 8), at('2023-12-04', 16)]);
      },
      getPartnerSchedule: (partnerIds, start, stop, merge) => {
        scheduleCalls.push([partnerIds, start.toISOString(), stop.toISOString(), merge]);
        return new Map([
          [1, intervals([new Date('2023-12-04T08:00:00Z'), new Date('2023-12-04T09:00:00Z')])],
        ]);
      },
    });
    expect([...result.keys()]).toEqual([1]);
    expect([...result.get(1)!]).toEqual([1]);
    expect(companyCalls).toEqual([['2023-12-03T23:00:00.000Z', '2023-12-04T22:59:59.000Z']]);
    expect(scheduleCalls).toEqual([
      [[1], '2023-12-04T08:00:00.000Z', '2023-12-04T10:00:00.000Z', false],
    ]);
  });

  test('no complete event means no provider call', () => {
    let called = false;
    const result = computeUnavailablePartnerIds({
      events: [event({ partnerIds: [] })],
      companyTimeZone: TZ,
      getCompanyWorkIntervals: () => {
        called = true;
        return intervals();
      },
      getPartnerSchedule: () => new Map(),
    });
    expect(result.size).toBe(0);
    expect(called).toBe(false);
  });

  test('an event with an empty interval is skipped', () => {
    let scheduleCalled = false;
    const result = computeUnavailablePartnerIds({
      events: [
        event({
          allday: true,
          start: new Date('2023-12-09T08:00:00Z'),
          stop: new Date('2023-12-10T18:00:00Z'),
          startDate: '2023-12-09',
          stopDate: '2023-12-10',
        }),
      ],
      companyTimeZone: TZ,
      getCompanyWorkIntervals: () => intervals([at('2023-12-04', 8), at('2023-12-04', 16)]),
      getPartnerSchedule: () => {
        scheduleCalled = true;
        return new Map();
      },
    });
    expect(result.size).toBe(0);
    expect(scheduleCalled).toBe(false);
  });
});

describe('get_unusual_days selection and period (:33-50)', () => {
  test('partners are used only when selected and at least one has an employee', () => {
    expect(usesPartnerUnusualDays([10], true)).toBe(true);
    expect(usesPartnerUnusualDays([10], false)).toBe(false);
    expect(usesPartnerUnusualDays([], true)).toBe(false);
  });

  test('the fallback period is formatted as naive datetimes', () => {
    expect(formatUnusualDaysPeriod('2024-01-01', '2024-01-31')).toEqual({
      start: '2024-01-01 00:00:00',
      stop: '2024-01-31 23:59:59',
    });
    expect(formatUnusualDaysPeriod('2024-01-01T12:30:00', null)).toEqual({
      start: '2024-01-01 00:00:00',
      stop: null,
    });
  });
});
