import { describe, expect, test } from 'bun:test';

import {
  localDayEnd,
  localDayOf,
  localDayStart,
  pythonRound,
  startOfLocalMonth,
  timeZoneOffset,
  wallClockAt,
  wallClockToUtc,
} from '../index';

// Odoo 20 source: hr_holidays_attendance/models/hr_employee.py:15-22 and
// hr_version.py:101,115-121 use Python zoneinfo; the semantics are Python's.

describe('wall-clock helpers', () => {
  test('reads the local clock of an instant', () => {
    expect(wallClockAt(new Date('2026-05-20T10:00:00Z'), 'Europe/Brussels')).toEqual({
      year: 2026,
      month: 5,
      day: 20,
      hour: 12,
      minute: 0,
      second: 0,
      millisecond: 0,
    });
    expect(wallClockAt(new Date('2026-01-15T10:00:00Z'), 'Europe/Brussels').hour).toBe(11);
  });

  test('offset is positive east of UTC and follows DST', () => {
    expect(timeZoneOffset(new Date('2026-05-20T10:00:00Z'), 'Europe/Brussels')).toBe(7_200_000);
    expect(timeZoneOffset(new Date('2026-01-15T10:00:00Z'), 'Europe/Brussels')).toBe(3_600_000);
    expect(timeZoneOffset(new Date('2026-05-20T10:00:00Z'), 'UTC')).toBe(0);
  });

  test('round-trips a wall clock through the instant', () => {
    const instant = new Date('2026-05-20T10:00:00Z');
    expect(wallClockToUtc(wallClockAt(instant, 'Europe/Brussels'), 'Europe/Brussels')).toEqual(
      instant,
    );
  });

  test('the local day of an instant can differ from its UTC day', () => {
    // 23:30Z is 00:30 the next day in Brussels (winter, +01:00).
    expect(localDayOf(new Date('2022-12-12T23:30:00Z'), 'Europe/Brussels')).toBe('2022-12-13');
    expect(localDayOf(new Date('2022-12-12T23:30:00Z'), 'UTC')).toBe('2022-12-12');
    // 22:30Z is still 23:30 the same day in Brussels.
    expect(localDayOf(new Date('2022-12-12T22:30:00Z'), 'Europe/Brussels')).toBe('2022-12-12');
  });

  test('local day bounds are midnight and end of day in UTC', () => {
    expect(localDayStart('2022-12-12', 'Europe/Brussels').toISOString()).toBe(
      '2022-12-11T23:00:00.000Z',
    );
    expect(localDayEnd('2022-12-12', 'Europe/Brussels').toISOString()).toBe(
      '2022-12-12T22:59:59.999Z',
    );
  });

  test('the month starts at local midnight on the first', () => {
    expect(
      startOfLocalMonth(new Date('2026-05-20T10:00:00Z'), 'Europe/Brussels').toISOString(),
    ).toBe('2026-04-30T22:00:00.000Z');
    expect(startOfLocalMonth(new Date('2026-05-20T10:00:00Z'), 'UTC').toISOString()).toBe(
      '2026-05-01T00:00:00.000Z',
    );
  });

  test('pythonRound rounds halves to even', () => {
    expect(pythonRound(2.5)).toBe(2);
    expect(pythonRound(3.5)).toBe(4);
    expect(pythonRound(0.125, 2)).toBe(0.12);
    expect(pythonRound(0.375, 2)).toBe(0.38);
    expect(pythonRound(-0.5)).toBe(0);
    expect(pythonRound(1.234, 2)).toBe(1.23);
  });
});
