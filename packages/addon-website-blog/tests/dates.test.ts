import { describe, expect, test } from 'bun:test';

import {
  addMonthsClamped,
  formatDate,
  formatIsoDatetime,
  formatServerDatetime,
  parseServerDatetime,
} from '../index';

function naive(year: number, month: number, day: number, hour = 0): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

describe('dates', () => {
  test('addMonthsClamped clamps the day like relativedelta', () => {
    expect(formatServerDatetime(addMonthsClamped(naive(2024, 1, 31, 10), 1))).toBe(
      '2024-02-29 10:00:00',
    );
    expect(formatServerDatetime(addMonthsClamped(naive(2025, 1, 31), 1))).toBe(
      '2025-02-28 00:00:00',
    );
    expect(formatServerDatetime(addMonthsClamped(naive(2024, 12, 31), 2))).toBe(
      '2025-02-28 00:00:00',
    );
    expect(formatServerDatetime(addMonthsClamped(naive(2024, 3, 15), -1))).toBe(
      '2024-02-15 00:00:00',
    );
  });

  test('formatServerDatetime and formatDate use UTC fields', () => {
    expect(formatServerDatetime(naive(2021, 3, 22, 7))).toBe('2021-03-22 07:00:00');
    expect(formatDate(naive(2021, 3, 22, 7))).toBe('2021-03-22');
  });

  test('formatIsoDatetime is seconds-precision UTC ISO 8601', () => {
    const value = naive(2024, 1, 31, 10);
    value.setUTCMinutes(20);
    value.setUTCSeconds(30);
    expect(formatIsoDatetime(value)).toBe('2024-01-31T10:20:30+00:00');
  });

  test('parseServerDatetime reads the Odoo server format', () => {
    expect(parseServerDatetime('2021-03-22 07:00:00')?.toISOString()).toBe(
      '2021-03-22T07:00:00.000Z',
    );
    expect(parseServerDatetime('2021-03-22')).toBeNull();
  });
});
