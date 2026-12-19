import { describe, expect, test } from 'bun:test';

import {
  daysInMonth,
  formatCalendarDate,
  formatNaiveDateTime,
  parseCalendarDate,
  shiftCalendarDate,
  shiftNaiveDateTime,
} from '../index';

// Odoo 20 source: data_recycle_model.py:136-137, :189-197, :203 and
// dateutil.relativedelta.

describe('daysInMonth', () => {
  test('uses the Gregorian leap-year rule', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2023, 2)).toBe(28);
    expect(daysInMonth(1900, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2024, 1)).toBe(31);
    expect(daysInMonth(2024, 4)).toBe(30);
  });

  test('rejects an impossible month', () => {
    expect(() => daysInMonth(2024, 13)).toThrow();
  });
});

describe('parseCalendarDate', () => {
  test('round-trips a real day', () => {
    expect(parseCalendarDate('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 });
  });

  test('rejects an impossible day', () => {
    expect(() => parseCalendarDate('2023-02-29')).toThrow();
    expect(() => parseCalendarDate('2024-2-9')).toThrow();
  });
});

describe('shiftCalendarDate (relativedelta)', () => {
  test('clamps the day when adding months', () => {
    expect(shiftCalendarDate('2024-01-31', { months: 1 })).toBe('2024-02-29');
    expect(shiftCalendarDate('2023-01-31', { months: 1 })).toBe('2023-02-28');
  });

  test('clamps the day when subtracting months', () => {
    expect(shiftCalendarDate('2024-03-31', { months: -1 })).toBe('2024-02-29');
  });

  test('clamps the day when adding years', () => {
    expect(shiftCalendarDate('2024-02-29', { years: 1 })).toBe('2025-02-28');
    expect(shiftCalendarDate('2024-02-29', { years: -1 })).toBe('2023-02-28');
  });

  test('adds weeks and days as plain days', () => {
    expect(shiftCalendarDate('2024-01-01', { weeks: 2 })).toBe('2024-01-15');
    expect(shiftCalendarDate('2024-01-01', { days: -1 })).toBe('2023-12-31');
  });

  test('applies months before days', () => {
    expect(shiftCalendarDate('2024-01-31', { months: 1, days: 1 })).toBe('2024-03-01');
  });
});

describe('shiftNaiveDateTime', () => {
  test('keeps the time of day while clamping the date', () => {
    const value = new Date(Date.UTC(2024, 0, 31, 12, 30, 15));
    expect(shiftNaiveDateTime(value, { months: 1 })).toEqual(
      new Date(Date.UTC(2024, 1, 29, 12, 30, 15)),
    );
  });

  test('does not mutate its input', () => {
    const value = new Date(Date.UTC(2024, 0, 31, 12, 30, 15));
    shiftNaiveDateTime(value, { months: 1 });
    expect(value).toEqual(new Date(Date.UTC(2024, 0, 31, 12, 30, 15)));
  });
});

describe('formatting', () => {
  test('formats the naive datetime like fields.Datetime.to_string', () => {
    expect(formatNaiveDateTime(new Date(Date.UTC(2024, 1, 29, 1, 2, 3)))).toBe(
      '2024-02-29 01:02:03',
    );
  });

  test('formats the UTC calendar day', () => {
    expect(formatCalendarDate(new Date(Date.UTC(2024, 1, 29, 23, 59)))).toBe('2024-02-29');
  });
});
