import { describe, expect, test } from 'bun:test';

import {
  addCalendarDays,
  calendarDateAt,
  daysInMonth,
  floatRepr,
  floatRound,
  floatToTime,
  formatOdooDateTime,
  parseOdooDateTime,
  wallClockToUtc,
  weekdayIndexOf,
} from '../index';

// Odoo 20 source: odoo/tools/float_utils.py, odoo/tools/date_utils.py and the
// zoneinfo reads of addons/lunch (pinned 67611077d3ee).

describe('floatRound (float_utils.float_round, HALF-UP)', () => {
  test('corrects the binary representation of decimal ties', () => {
    expect(floatRound(2.675, 2)).toBe(2.68);
    expect(floatRound(1.005, 2)).toBe(1.01);
    expect(floatRound(-2.675, 2)).toBe(-2.68);
  });

  test('rounds to units and keeps exact values', () => {
    expect(floatRound(2.5, 0)).toBe(3);
    expect(floatRound(12.05, 2)).toBe(12.05);
    expect(floatRound(0, 2)).toBe(0);
  });

  test('HALF-EVEN rounds ties to the even neighbour', () => {
    expect(floatRound(2.5, 0, 'HALF-EVEN')).toBe(2);
    expect(floatRound(3.5, 0, 'HALF-EVEN')).toBe(4);
  });
});

describe('floatRepr (float_utils.float_repr)', () => {
  test('prints the fixed digits and normalizes a zero', () => {
    expect(floatRepr(12.05, 2)).toBe('12.05');
    expect(floatRepr(9, 2)).toBe('9.00');
    expect(floatRepr(0.0000001, 2)).toBe('0.00');
  });
});

describe('calendar dates', () => {
  test('adds days across a leap month', () => {
    expect(addCalendarDays('2024-02-28', 2)).toBe('2024-03-01');
    expect(addCalendarDays('2024-03-01', -1)).toBe('2024-02-29');
  });

  test('weekdayIndexOf is Python weekday (Monday 0)', () => {
    expect(weekdayIndexOf('2021-01-29')).toBe(4);
    expect(weekdayIndexOf('2021-01-31')).toBe(6);
  });

  test('daysInMonth follows the Gregorian rule', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(daysInMonth(2026, 1)).toBe(31);
  });
});

describe('timezone reads', () => {
  test('calendarDateAt is Date.context_today in the timezone', () => {
    const instant = new Date(Date.UTC(2021, 0, 29, 23, 30));
    expect(calendarDateAt(instant, 'Asia/Tokyo')).toBe('2021-01-30');
    expect(calendarDateAt(instant, 'America/New_York')).toBe('2021-01-29');
    expect(calendarDateAt(instant, null)).toBe('2021-01-29');
  });

  test('wallClockToUtc combines a date and time in the timezone', () => {
    const instant = wallClockToUtc(
      '2021-01-29',
      { hour: 10, minute: 0, second: 0 },
      'America/New_York',
    );
    expect(instant.toISOString()).toBe('2021-01-29T15:00:00.000Z');
  });
});

describe('odoo datetime wire format', () => {
  test('round-trips a naive UTC datetime', () => {
    const instant = parseOdooDateTime('2021-01-29 15:00:00');
    expect(formatOdooDateTime(instant)).toBe('2021-01-29 15:00:00');
  });

  test('rejects a malformed value', () => {
    expect(() => parseOdooDateTime('2021-01-29T15:00:00')).toThrow();
  });
});

describe('floatToTime (date_utils.float_to_time)', () => {
  test('splits hours and rounds minutes', () => {
    expect(floatToTime(10.5)).toEqual({ hour: 10, minute: 30, second: 0 });
    expect(floatToTime(10)).toEqual({ hour: 10, minute: 0, second: 0 });
  });

  test('carries 60 rounded minutes into the hour', () => {
    expect(floatToTime(16.9959)).toEqual({ hour: 17, minute: 0, second: 0 });
  });

  test('24 hours is the last second of the day', () => {
    expect(floatToTime(24)).toEqual({ hour: 23, minute: 59, second: 59 });
  });
});
