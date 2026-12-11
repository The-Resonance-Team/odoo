import { describe, expect, test } from 'bun:test';

import { addHours, addMonths, addRepeatInterval, compareOdooDateTimes, dateOf } from '../index';

// Odoo 20 source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee) and dateutil.relativedelta for the repeat arithmetic.

describe('addHours (_compute_schedule_end, :348-350)', () => {
  test('one hour later on the same day', () => {
    expect(addHours('2026-01-05 10:15:00', 1)).toBe('2026-01-05 11:15:00');
    // A fractional request duration must not be truncated to whole hours.
    expect(addHours('2026-01-05 10:15:00', 1.5)).toBe('2026-01-05 11:45:00');
  });

  test('crosses midnight and the month boundary', () => {
    expect(addHours('2026-01-31 23:30:00', 1)).toBe('2026-02-01 00:30:00');
  });
});

describe('dateOf (failure date, :98)', () => {
  test('drops the time part', () => {
    expect(dateOf('2026-03-09 18:45:12')).toBe('2026-03-09');
  });
});

describe('addMonths (dateutil relativedelta)', () => {
  test('clamps the day to the target month length', () => {
    // 2024 is a leap year: January 31 + 1 month is February 29.
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2025-01-31', 1)).toBe('2025-02-28');
  });

  test('a year is twelve months', () => {
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28');
  });
});

describe('addRepeatInterval (write recurrence, :461)', () => {
  test('days and weeks add calendar days', () => {
    expect(addRepeatInterval('2026-01-05 09:00:00', 'day', 3)).toBe('2026-01-08 09:00:00');
    expect(addRepeatInterval('2026-01-05 09:00:00', 'week', 2)).toBe('2026-01-19 09:00:00');
  });

  test('months and years keep the time and clamp the day', () => {
    expect(addRepeatInterval('2026-01-31 09:00:00', 'month', 1)).toBe('2026-02-28 09:00:00');
    expect(addRepeatInterval('2024-02-29 09:00:00', 'year', 1)).toBe('2025-02-28 09:00:00');
  });
});

describe('compareOdooDateTimes', () => {
  test('orders the fixed wire form', () => {
    expect(compareOdooDateTimes('2026-01-05 09:00:00', '2026-01-05 10:00:00')).toBe(-1);
    expect(compareOdooDateTimes('2026-01-05 10:00:00', '2026-01-05 10:00:00')).toBe(0);
    expect(compareOdooDateTimes('2026-01-06 09:00:00', '2026-01-05 10:00:00')).toBe(1);
  });
});
