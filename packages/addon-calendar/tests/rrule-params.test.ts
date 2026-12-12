import { describe, expect, test } from 'bun:test';

import { checkRruleSerialize, computeRruleParams, computeStartOfPeriod } from '../index';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_recurrence.py
//   _rrule_serialize :385-396, _get_start_of_period :453-471,
//   _get_rrule :590-633.
// Odoo cases: odoo-old/addons/calendar/tests/test_event_recurrence.py
//   test_backward_pass_dst :317 (a period start across a DST change).

describe('checkRruleSerialize', () => {
  // _rrule_serialize :385-396 raises UserError.
  test('a non-positive interval is an error', () => {
    expect(checkRruleSerialize({ interval: 0, endType: 'count', count: 3 })).toBe(
      'The interval cannot be negative.',
    );
    expect(checkRruleSerialize({ interval: -2, endType: 'count', count: 3 })).toBe(
      'The interval cannot be negative.',
    );
  });
  test('a non-positive count is an error only for a count end', () => {
    expect(checkRruleSerialize({ interval: 1, endType: 'count', count: 0 })).toBe(
      'The number of repetitions cannot be negative.',
    );
    expect(checkRruleSerialize({ interval: 1, endType: 'forever', count: 0 })).toBeNull();
    expect(checkRruleSerialize({ interval: 1, endType: 'count', count: 3 })).toBeNull();
  });
});

describe('computeRruleParams', () => {
  // _get_rrule :590-633.
  const base = {
    rruleType: 'weekly' as const,
    interval: 1,
    monthBy: 'date' as const,
    day: 1,
    weekday: null,
    byday: null,
    weekdays: [] as const,
    weekStart: 1,
    endType: 'count' as const,
    count: 3,
    until: null,
  };

  test('monthly by date sets bymonthday', () => {
    expect(
      computeRruleParams({
        ...base,
        rruleType: 'monthly',
        monthBy: 'date',
        day: 15,
        endType: 'count',
        count: 3,
      }),
    ).toEqual({ freq: 'MONTHLY', dtstart: null, interval: 1, bymonthday: 15, count: 3 });
  });

  test('monthly by day sets the nth weekday', () => {
    expect(
      computeRruleParams({
        ...base,
        rruleType: 'monthly',
        monthBy: 'day',
        weekday: 'TUE',
        byday: '3',
      }),
    ).toEqual({
      freq: 'MONTHLY',
      dtstart: null,
      interval: 1,
      byweekday: [{ weekday: 'TU', n: 3 }],
      count: 3,
    });
  });

  test('weekly sets byweekday and the language week start', () => {
    expect(computeRruleParams({ ...base, weekdays: ['MO', 'WE'], weekStart: 1 })).toEqual({
      freq: 'WEEKLY',
      dtstart: null,
      interval: 1,
      byweekday: [{ weekday: 'MO' }, { weekday: 'WE' }],
      wkst: 0,
      count: 3,
    });
    expect(computeRruleParams({ ...base, weekdays: ['MO'], weekStart: 7 }).wkst).toBe(6);
  });

  test('weekly without a day raises the UserError message', () => {
    expect(() => computeRruleParams({ ...base, weekdays: [] })).toThrow(
      'You have to choose at least one day in the week',
    );
  });

  test('count is capped at MAX_RECURRENT_EVENT', () => {
    expect(computeRruleParams({ ...base, weekdays: ['MO'], count: 1000 }).count).toBe(720);
  });

  test('forever counts follow the year horizon', () => {
    const limitYears = 1;
    expect(
      computeRruleParams({ ...base, rruleType: 'yearly', endType: 'forever', limitYears }).count,
    ).toBe(1);
    expect(
      computeRruleParams({ ...base, rruleType: 'monthly', endType: 'forever', limitYears }).count,
    ).toBe(12);
    expect(
      computeRruleParams({ ...base, weekdays: ['MO'], endType: 'forever', limitYears }).count,
    ).toBe(52);
    expect(
      computeRruleParams({ ...base, weekdays: ['MO', 'WE'], endType: 'forever', limitYears }).count,
    ).toBe(104);
    expect(
      computeRruleParams({
        ...base,
        rruleType: 'daily',
        endType: 'forever',
        interval: 2,
        limitYears,
      }).count,
    ).toBe(182);
  });

  test('an end date becomes the last millisecond of the day', () => {
    // datetime.combine(until, time.max), microseconds truncated to ms.
    expect(
      computeRruleParams({ ...base, weekdays: ['MO'], endType: 'end_date', until: '2024-11-15' })
        .until,
    ).toEqual(new Date(Date.UTC(2024, 10, 15, 23, 59, 59, 999)));
  });
});

describe('computeStartOfPeriod', () => {
  // _get_start_of_period :453-471.
  test('weekly goes back to the language week start', () => {
    expect(
      computeStartOfPeriod({
        dt: new Date('2019-10-23T08:00:00Z'),
        rruleType: 'weekly',
        weekStart: 1,
        timeZone: 'UTC',
      }).toISOString(),
    ).toBe('2019-10-21T08:00:00.000Z');
    expect(
      computeStartOfPeriod({
        dt: new Date('2019-10-23T08:00:00Z'),
        rruleType: 'weekly',
        weekStart: 7,
        timeZone: 'UTC',
      }).toISOString(),
    ).toBe('2019-10-20T08:00:00.000Z');
  });

  test('weekly on the week start day stays on the same day', () => {
    expect(
      computeStartOfPeriod({
        dt: new Date('2019-10-21T08:00:00Z'),
        rruleType: 'weekly',
        weekStart: 1,
        timeZone: 'UTC',
      }).toISOString(),
    ).toBe('2019-10-21T08:00:00.000Z');
  });

  test('weekly on a date keeps the date', () => {
    expect(
      computeStartOfPeriod({
        dt: new Date('2019-10-23T00:00:00Z'),
        rruleType: 'weekly',
        weekStart: 1,
        timeZone: 'UTC',
        isDate: true,
      }).toISOString(),
    ).toBe('2019-10-21T00:00:00.000Z');
  });

  test('monthly goes back to the first of the month', () => {
    expect(
      computeStartOfPeriod({
        dt: new Date('2019-10-23T08:00:00Z'),
        rruleType: 'monthly',
        weekStart: 1,
        timeZone: 'UTC',
      }).toISOString(),
    ).toBe('2019-10-01T08:00:00.000Z');
  });

  test('monthly on a date keeps the date', () => {
    expect(
      computeStartOfPeriod({
        dt: new Date('2019-10-23T00:00:00Z'),
        rruleType: 'monthly',
        weekStart: 1,
        timeZone: 'UTC',
        isDate: true,
      }).toISOString(),
    ).toBe('2019-10-01T00:00:00.000Z');
  });

  test('daily leaves the date unchanged', () => {
    const dt = new Date('2019-10-23T08:00:00Z');
    expect(computeStartOfPeriod({ dt, rruleType: 'daily', weekStart: 1, timeZone: 'UTC' })).toEqual(
      dt,
    );
  });

  test('a DST change between the dates keeps the original date', () => {
    // test_backward_pass_dst :317: Europe/Brussels switched on 26 March 2023;
    // going back to 1 March would cross the change, so Odoo keeps 27 March.
    const dt = new Date('2023-03-27T07:00:00Z');
    expect(
      computeStartOfPeriod({
        dt,
        rruleType: 'monthly',
        weekStart: 1,
        timeZone: 'Europe/Brussels',
      }),
    ).toEqual(dt);
  });

  test('no DST change still goes back to the first of the month', () => {
    expect(
      computeStartOfPeriod({
        dt: new Date('2023-11-15T09:30:00Z'),
        rruleType: 'monthly',
        weekStart: 1,
        timeZone: 'Europe/Brussels',
      }).toISOString(),
    ).toBe('2023-11-01T09:30:00.000Z');
  });
});
