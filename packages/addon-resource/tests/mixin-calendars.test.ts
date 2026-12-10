import { describe, expect, test } from 'bun:test';

import {
  getCalendars,
  getHoursPerDayBatch,
  getHoursPerWeekBatch,
  groupRecordIdsByCalendar,
  mapResourceResultsToRecords,
} from '../index';

// Odoo 20 source: odoo-old/addons/resource/models/resource_mixin.py
//   _get_calendars :82-91, _get_hours_per_week_batch :93-99,
//   _get_hours_per_day_batch :101-107, grouping :133-137, :177-179, :231-234,
//   resource-to-record conversion :150-151, :201-202.
// Odoo case: addons/test_resource/tests/test_resource.py:24-31 (a mixin record
// reads its resource calendar; an empty recordset reads the company one).
// The resource hours are related to the calendar (resource_resource.py:60-61).

const calendars = [
  { id: 5n, hoursPerWeek: 40, hoursPerDay: 8 },
  { id: 6n, hoursPerWeek: 30, hoursPerDay: 7.5 },
];

describe('getCalendars (_get_calendars, :82-91)', () => {
  test('each record id maps to its calendar id', () => {
    // test_resource.py:31: Jean's mixin calendar is Jean's calendar.
    expect([
      ...getCalendars([
        { id: 1n, calendarId: 5n },
        { id: 2n, calendarId: 6n },
      ]),
    ]).toEqual([
      [1n, 5n],
      [2n, 6n],
    ]);
  });

  test('an empty recordset gives an empty map', () => {
    expect(getCalendars([]).size).toBe(0);
  });
});

describe('getHoursPerWeekBatch (_get_hours_per_week_batch, :93-99)', () => {
  test('the calendar weekly hours are read per record', () => {
    expect([
      ...getHoursPerWeekBatch(
        [
          { id: 1n, calendarId: 5n },
          { id: 2n, calendarId: 6n },
        ],
        calendars,
      ),
    ]).toEqual([
      [1n, 40],
      [2n, 30],
    ]);
  });

  test('a missing calendar reads as 0', () => {
    expect([...getHoursPerWeekBatch([{ id: 1n, calendarId: null }], calendars)]).toEqual([[1n, 0]]);
  });

  test('an empty recordset gives an empty map', () => {
    expect(getHoursPerWeekBatch([], calendars).size).toBe(0);
  });
});

describe('getHoursPerDayBatch (_get_hours_per_day_batch, :101-107)', () => {
  test('the calendar daily hours are read per record', () => {
    // resource_resource.py:60-61: hours_per_day is related to the calendar.
    // test_resource_calendar.py:52-67 configures a flexible calendar with 7h/day.
    expect([
      ...getHoursPerDayBatch(
        [
          { id: 1n, calendarId: 5n },
          { id: 2n, calendarId: 6n },
        ],
        calendars,
      ),
    ]).toEqual([
      [1n, 8],
      [2n, 7.5],
    ]);
  });

  test('a missing calendar reads as 0', () => {
    expect([...getHoursPerDayBatch([{ id: 1n, calendarId: null }], calendars)]).toEqual([[1n, 0]]);
  });
});

describe('groupRecordIdsByCalendar (grouping, :133-137, :177-179, :231-234)', () => {
  test('records are grouped under their calendar, in record order', () => {
    expect([
      ...groupRecordIdsByCalendar([
        { id: 1n, calendarId: 5n },
        { id: 2n, calendarId: 6n },
        { id: 3n, calendarId: 5n },
      ]),
    ]).toEqual([
      [5n, [1n, 3n]],
      [6n, [2n]],
    ]);
  });

  test('an override calendar groups every record under it', () => {
    // :132-133: {calendar: self.resource_id} when a calendar is given.
    expect([
      ...groupRecordIdsByCalendar(
        [
          { id: 1n, calendarId: 5n },
          { id: 2n, calendarId: 6n },
        ],
        9n,
      ),
    ]).toEqual([[9n, [1n, 2n]]]);
  });

  test('a record without calendar groups under null', () => {
    expect([...groupRecordIdsByCalendar([{ id: 1n, calendarId: null }])]).toEqual([[null, [1n]]]);
  });

  test('an empty recordset gives an empty map', () => {
    expect(groupRecordIdsByCalendar([]).size).toBe(0);
  });
});

describe('mapResourceResultsToRecords (conversion, :150-151, :201-202)', () => {
  const results = new Map<bigint, string>([
    [10n, 'a'],
    [20n, 'b'],
  ]);

  test('results keyed by resource become results keyed by record', () => {
    expect([
      ...mapResourceResultsToRecords(
        [
          { id: 1n, resourceId: 10n },
          { id: 2n, resourceId: 20n },
        ],
        results,
      ),
    ]).toEqual([
      [1n, 'a'],
      [2n, 'b'],
    ]);
  });

  test('records sharing a resource collapse to the last record id', () => {
    // :124: mapped_employees = {e.resource_id.id: e.id for e in self}.
    expect([
      ...mapResourceResultsToRecords(
        [
          { id: 1n, resourceId: 10n },
          { id: 2n, resourceId: 10n },
        ],
        results,
      ),
    ]).toEqual([[2n, 'a']]);
  });

  test('the output follows the first appearance of each resource', () => {
    expect([
      ...mapResourceResultsToRecords(
        [
          { id: 1n, resourceId: 10n },
          { id: 2n, resourceId: 20n },
          { id: 3n, resourceId: 10n },
        ],
        results,
      ),
    ]).toEqual([
      [3n, 'a'],
      [2n, 'b'],
    ]);
  });

  test('a missing resource result throws', () => {
    expect(() => mapResourceResultsToRecords([{ id: 1n, resourceId: 99n }], results)).toThrow(
      'No result for resource 99',
    );
  });

  test('an empty recordset gives an empty map', () => {
    expect(mapResourceResultsToRecords([], results).size).toBe(0);
  });
});
