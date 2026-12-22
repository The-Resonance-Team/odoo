import { describe, expect, test } from 'bun:test';

import { formatDdMmYyyy, parseCalendarDate } from '../index';

describe('calendar date', () => {
  test('formats the QWeb dd.MM.yyyy date', () => {
    expect(formatDdMmYyyy('2026-02-09')).toBe('09.02.2026');
    expect(formatDdMmYyyy('2026-12-22')).toBe('22.12.2026');
  });

  test('parses a valid day', () => {
    expect(parseCalendarDate('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 });
  });

  test('rejects malformed and impossible dates', () => {
    expect(() => parseCalendarDate('09/02/2026')).toThrow('expected YYYY-MM-DD');
    expect(() => parseCalendarDate('2026-02-30')).toThrow('invalid calendar date');
    expect(() => parseCalendarDate('2025-02-29')).toThrow('invalid calendar date');
  });
});
