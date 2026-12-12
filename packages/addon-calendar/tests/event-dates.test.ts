import { describe, expect, test } from 'bun:test';

import {
  computeEventDates,
  computeEventDuration,
  computeEventStop,
  planDateInverse,
} from '@odoo/addon-calendar';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_event.py (pinned
// 67611077d3ee)
//   _compute_dates    :506-519
//   _compute_duration :521-524
//   _compute_stop     :543-559
//   _inverse_dates    :574-607
//   _get_duration     :2140-2145

const dt = (iso: string): Date => new Date(iso);

describe('computeEventDates (_compute_dates, :506-519)', () => {
  test('an all-day event exposes the dates of start and stop', () => {
    // test_calendar.py:86-99 (test_event_allday) creates 2018-10-16 00:00 ->
    // 2018-10-18 00:00; the inverse rewrites them as 08:00 -> 18:00.
    expect(
      computeEventDates({
        allday: true,
        start: dt('2018-10-16T08:00:00Z'),
        stop: dt('2018-10-18T18:00:00Z'),
      }),
    ).toEqual({ startDate: '2018-10-16', stopDate: '2018-10-18' });
  });

  test('a timed event clears both dates', () => {
    expect(
      computeEventDates({
        allday: false,
        start: dt('2018-10-16T08:00:00Z'),
        stop: dt('2018-10-16T09:00:00Z'),
      }),
    ).toEqual({ startDate: null, stopDate: null });
  });

  test('an all-day event without both datetimes clears both dates', () => {
    expect(
      computeEventDates({ allday: true, start: dt('2018-10-16T08:00:00Z'), stop: null }),
    ).toEqual({ startDate: null, stopDate: null });
    expect(
      computeEventDates({ allday: true, start: null, stop: dt('2018-10-18T18:00:00Z') }),
    ).toEqual({ startDate: null, stopDate: null });
  });
});

describe('computeEventDuration (_compute_duration :521-524, _get_duration :2140-2145)', () => {
  test('the hours between start and stop, rounded to two decimals', () => {
    expect(
      computeEventDuration({ start: dt('2011-04-30T16:00:00Z'), stop: dt('2011-04-30T18:30:00Z') }),
    ).toBe(2.5);
    expect(
      computeEventDuration({ start: dt('2011-04-30T16:00:00Z'), stop: dt('2011-04-30T20:19:59Z') }),
    ).toBe(4.33);
  });

  test('missing bounds give zero', () => {
    expect(computeEventDuration({ start: null, stop: dt('2011-04-30T18:30:00Z') })).toBe(0);
    expect(computeEventDuration({ start: dt('2011-04-30T16:00:00Z'), stop: null })).toBe(0);
  });

  test('halves round to even like Python round(duration, 2)', () => {
    // 450 s = 0.125 h and 1350 s = 0.375 h are exact halves at two decimals.
    expect(
      computeEventDuration({ start: dt('2020-01-01T00:00:00Z'), stop: dt('2020-01-01T00:07:30Z') }),
    ).toBe(0.12);
    expect(
      computeEventDuration({ start: dt('2020-01-01T00:00:00Z'), stop: dt('2020-01-01T00:22:30Z') }),
    ).toBe(0.38);
    // 9630 s = 2.675 h is stored just below the decimal, so Python gives 2.67.
    expect(
      computeEventDuration({ start: dt('2020-01-01T00:00:00Z'), stop: dt('2020-01-01T02:40:30Z') }),
    ).toBe(2.67);
  });

  test('a one-hour duration survives a DST shift', () => {
    // test_event_recurrence.py:231-275 asserts duration [1, 1] across DST:
    // duration is computed on the UTC datetimes.
    expect(
      computeEventDuration({ start: dt('2002-10-20T05:30:00Z'), stop: dt('2002-10-20T06:30:00Z') }),
    ).toBe(1);
  });
});

describe('computeEventStop (_compute_stop, :543-559)', () => {
  test('start plus the duration in minutes', () => {
    expect(
      computeEventStop({ start: dt('2011-04-30T16:00:00Z'), duration: 2.5, allday: false }),
    ).toEqual(dt('2011-04-30T18:30:00Z'));
    expect(
      computeEventStop({ start: dt('2011-04-30T16:00:00Z'), duration: 0.25, allday: false }),
    ).toEqual(dt('2011-04-30T16:15:00Z'));
  });

  test('a missing or zero duration falls back to one hour', () => {
    expect(
      computeEventStop({ start: dt('2011-04-30T16:00:00Z'), duration: null, allday: false }),
    ).toEqual(dt('2011-04-30T17:00:00Z'));
    expect(
      computeEventStop({ start: dt('2011-04-30T16:00:00Z'), duration: 0, allday: false }),
    ).toEqual(dt('2011-04-30T17:00:00Z'));
  });

  test('the minutes round half to even', () => {
    // 0.125 h = 7.5 min -> 8; 0.375 h = 22.5 min -> 22.
    expect(
      computeEventStop({ start: dt('2020-01-01T00:00:00Z'), duration: 0.125, allday: false }),
    ).toEqual(dt('2020-01-01T00:08:00Z'));
    expect(
      computeEventStop({ start: dt('2020-01-01T00:00:00Z'), duration: 0.375, allday: false }),
    ).toEqual(dt('2020-01-01T00:22:00Z'));
  });

  test('an all-day event stops one second earlier', () => {
    expect(
      computeEventStop({ start: dt('2018-10-16T08:00:00Z'), duration: 10, allday: true }),
    ).toEqual(dt('2018-10-16T17:59:59Z'));
  });

  test('a missing start stays empty', () => {
    expect(computeEventStop({ start: null, duration: 2, allday: false })).toBeNull();
  });
});

describe('planDateInverse (_inverse_dates, :574-607)', () => {
  test('both dates set write 8:00 and 18:00 datetimes (test_event_allday)', () => {
    // test_calendar.py:86-99: start 2018-10-16, stop 2018-10-18 -> 08:00/18:00.
    expect(
      planDateInverse({
        allday: true,
        startDate: '2018-10-16',
        stopDate: '2018-10-18',
        start: dt('2018-10-16T00:00:00Z'),
        stop: dt('2018-10-18T00:00:00Z'),
      }),
    ).toEqual({ start: dt('2018-10-16T08:00:00Z'), stop: dt('2018-10-18T18:00:00Z') });
  });

  test('editing one date writes the datetime fields (test_push_meeting_start)', () => {
    // test_attendees.py:167-187: the Form edits stop_date/start_date of an
    // all-day event; both dates are set, so start/stop are rewritten.
    expect(
      planDateInverse({
        allday: true,
        startDate: '2019-10-25',
        stopDate: '2019-10-26',
        start: dt('2019-10-25T08:00:00Z'),
        stop: dt('2019-10-25T18:00:00Z'),
      }),
    ).toEqual({ start: dt('2019-10-25T08:00:00Z'), stop: dt('2019-10-26T18:00:00Z') });
  });

  test('without both dates the date fields are written from the mixed sources', () => {
    expect(
      planDateInverse({
        allday: true,
        startDate: null,
        stopDate: null,
        start: dt('2019-10-25T08:00:00Z'),
        stop: dt('2019-10-27T18:00:00Z'),
      }),
    ).toEqual({ startDate: '2019-10-25', stopDate: '2019-10-27' });
    expect(
      planDateInverse({
        allday: true,
        startDate: '2019-10-25',
        stopDate: null,
        start: dt('2019-10-25T00:00:00Z'),
        stop: dt('2019-10-27T00:00:00Z'),
      }),
    ).toEqual({ startDate: '2019-10-25', stopDate: '2019-10-27' });
  });

  test('a timed event writes nothing', () => {
    expect(
      planDateInverse({
        allday: false,
        startDate: null,
        stopDate: null,
        start: dt('2019-10-25T08:00:00Z'),
        stop: dt('2019-10-25T09:00:00Z'),
      }),
    ).toEqual({});
  });
});
