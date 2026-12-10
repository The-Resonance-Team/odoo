import { describe, expect, test } from 'bun:test';

import {
  checkTimeEfficiency,
  computeResourceHours,
  getCalendarDataAt,
  getCalendarsWithinPeriod,
  groupResourcesByTz,
  isFlexible,
  isFullyFlexible,
  matchesCalendarCompanyDomain,
  TIME_EFFICIENCY_ERROR,
} from '../index';

// Odoo 20 source: odoo-old/addons/resource/models/resource_resource.py
//   hours_per_week / hours_per_day :58-61, _check_time_efficiency :67-70,
//   calendar_id domain :52-57, _get_calendars_validity_within_period :192-216,
//   _is_fully_flexible :268-272, _get_calendar_data_at :274-288,
//   _is_flexible :290-294, _get_resources_per_tz :533-540; and
//   resource_calendar.py _is_flexible :105-110, _is_fully_flexible :112-117.
// Odoo cases: addons/test_resource/tests/test_resource.py:14-43 (calendar
// validity, the empty recordset uses the company calendar),
// addons/resource/tests/test_flexible_resource_calendar.py:17-34 (fully
// flexible 0/0 versus flexible with 8h/day) and test_resource_calendar.py:37
// (resources_per_tz as input).

describe('computeResourceHours (hours_per_week / hours_per_day, :58-61)', () => {
  test('the calendar hours are the resource hours', () => {
    expect(computeResourceHours({ hoursPerWeek: 40, hoursPerDay: 8 })).toEqual({
      hoursPerWeek: 40,
      hoursPerDay: 8,
    });
  });

  test('a missing calendar reads as 0', () => {
    expect(computeResourceHours(null)).toEqual({ hoursPerWeek: 0, hoursPerDay: 0 });
  });

  test('a calendar with 0 hours is not a missing calendar', () => {
    expect(computeResourceHours({ hoursPerWeek: 0, hoursPerDay: 0 })).toEqual({
      hoursPerWeek: 0,
      hoursPerDay: 0,
    });
  });
});

describe('checkTimeEfficiency (_check_time_efficiency, :67-70)', () => {
  test('a positive efficiency passes', () => {
    expect(checkTimeEfficiency(100)).toBeNull();
    expect(checkTimeEfficiency(0.5)).toBeNull();
  });

  test('zero is rejected', () => {
    // CHECK(time_efficiency>0), message at :69.
    expect(checkTimeEfficiency(0)).toBe(TIME_EFFICIENCY_ERROR);
  });

  test('a negative efficiency is rejected', () => {
    expect(checkTimeEfficiency(-1)).toBe(TIME_EFFICIENCY_ERROR);
  });

  test('NaN fails the comparison', () => {
    expect(checkTimeEfficiency(Number.NaN)).toBe(TIME_EFFICIENCY_ERROR);
  });
});

describe('matchesCalendarCompanyDomain (calendar_id domain, :52-57)', () => {
  test('the same company matches', () => {
    expect(matchesCalendarCompanyDomain(2n, 2n)).toBe(true);
  });

  test('another company does not match', () => {
    expect(matchesCalendarCompanyDomain(3n, 2n)).toBe(false);
  });

  test('unset matches unset only', () => {
    // Odoo's `=` with False matches the unset company.
    expect(matchesCalendarCompanyDomain(null, null)).toBe(true);
    expect(matchesCalendarCompanyDomain(null, 2n)).toBe(false);
    expect(matchesCalendarCompanyDomain(2n, null)).toBe(false);
  });
});

describe('getCalendarsWithinPeriod (_get_calendars_validity_within_period, :192-216)', () => {
  test('a resource maps to its own calendar', () => {
    expect([
      ...getCalendarsWithinPeriod(
        [
          { id: 1n, calendarId: 5n },
          { id: 2n, calendarId: 6n },
        ],
        9n,
        7n,
      ),
    ]).toEqual([
      [1n, 5n],
      [2n, 6n],
    ]);
  });

  test('an empty recordset maps the False key to the default company calendar', () => {
    // test_resource.py:35-43: calendars[False] is the company calendar.
    expect([...getCalendarsWithinPeriod([], 9n, 7n)]).toEqual([[null, 9n]]);
  });

  test('a default company without calendar falls back to the current company', () => {
    // :209: default_company and default_company.resource_calendar_id or env.company...
    expect([...getCalendarsWithinPeriod([], null, 7n)]).toEqual([[null, 7n]]);
  });

  test('no company calendar anywhere maps to null', () => {
    expect([...getCalendarsWithinPeriod([], null, null)]).toEqual([[null, null]]);
  });
});

describe('isFlexible / isFullyFlexible (_is_flexible, :290-294; _is_fully_flexible, :268-272)', () => {
  test('only undefined calendars are flexible', () => {
    // resource_calendar.py:105-110.
    expect(isFlexible('undefined')).toBe(true);
    expect(isFlexible('fixed')).toBe(false);
    expect(isFlexible('variable')).toBe(false);
    expect(isFlexible(null)).toBe(false);
  });

  test('a flexible calendar without hours target is fully flexible', () => {
    // resource_calendar.py:112-117; test_flexible_resource_calendar.py:17-25.
    expect(isFullyFlexible({ calendarType: 'undefined', hoursPerWeek: 0, hoursPerDay: 0 })).toBe(
      true,
    );
  });

  test('a flexible calendar with an hours target is not fully flexible', () => {
    expect(isFullyFlexible({ calendarType: 'undefined', hoursPerWeek: 40, hoursPerDay: 0 })).toBe(
      false,
    );
    expect(isFullyFlexible({ calendarType: 'undefined', hoursPerWeek: 0, hoursPerDay: 8 })).toBe(
      false,
    );
  });

  test('a fixed calendar is never fully flexible', () => {
    expect(isFullyFlexible({ calendarType: 'fixed', hoursPerWeek: 0, hoursPerDay: 0 })).toBe(false);
  });

  test('an unset calendar is not fully flexible', () => {
    expect(isFullyFlexible(null)).toBe(false);
  });
});

describe('getCalendarDataAt (_get_calendar_data_at, :274-288)', () => {
  test('each resource gives its calendar and hours', () => {
    expect([
      ...getCalendarDataAt([
        { id: 1n, calendarId: 5n, hoursPerWeek: 40, hoursPerDay: 8 },
        { id: 2n, calendarId: null, hoursPerWeek: 0, hoursPerDay: 0 },
      ]),
    ]).toEqual([
      [1n, { resourceCalendarId: 5n, hoursPerWeek: 40, hoursPerDay: 8 }],
      [2n, { resourceCalendarId: null, hoursPerWeek: 0, hoursPerDay: 0 }],
    ]);
  });

  test('an empty recordset gives an empty map', () => {
    expect(getCalendarDataAt([]).size).toBe(0);
  });
});

describe('groupResourcesByTz (_get_resources_per_tz, :533-540)', () => {
  test('resources are grouped by timezone in first-appearance order', () => {
    // resource_calendar.py:37: resources_per_tz = {ZoneInfo(...): resource}.
    expect([
      ...groupResourcesByTz([
        { id: 1n, tz: 'Europe/Brussels' },
        { id: 2n, tz: 'Asia/Tokyo' },
        { id: 3n, tz: 'Europe/Brussels' },
      ]),
    ]).toEqual([
      ['Europe/Brussels', [1n, 3n]],
      ['Asia/Tokyo', [2n]],
    ]);
  });

  test('an empty recordset gives an empty map', () => {
    expect(groupResourcesByTz([]).size).toBe(0);
  });
});
