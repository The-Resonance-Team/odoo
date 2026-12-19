import { describe, expect, test } from 'bun:test';

import {
  buildWorkingLocationSearchParams,
  computeWeekRange,
  normalizeLangWeekStart,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_calendar_google/models/res_users.py:15-45
// (_fetch_week_gevents).

describe('normalizeLangWeekStart (res_users.py:24)', () => {
  test('an unset week start defaults to Sunday', () => {
    expect(normalizeLangWeekStart(undefined)).toBe(6);
    expect(normalizeLangWeekStart(null)).toBe(6);
    expect(normalizeLangWeekStart('')).toBe(6);
  });

  test('Odoo language values are 1 (Monday) to 7 (Sunday)', () => {
    expect(normalizeLangWeekStart('1')).toBe(0);
    expect(normalizeLangWeekStart('3')).toBe(2);
    expect(normalizeLangWeekStart('7')).toBe(6);
  });

  test('numbers are accepted too', () => {
    expect(normalizeLangWeekStart(2)).toBe(1);
  });
});

describe('computeWeekRange (res_users.py:26-28)', () => {
  test('a Monday keeps itself for a Monday-start week', () => {
    expect(computeWeekRange('2025-04-28', 0)).toEqual({
      weekStart: '2025-04-28',
      weekEnd: '2025-05-05',
    });
  });

  test('the default Sunday start moves a Wednesday back to Sunday', () => {
    expect(computeWeekRange('2025-04-30', 6)).toEqual({
      weekStart: '2025-04-27',
      weekEnd: '2025-05-04',
    });
  });

  test('a Sunday belongs to the previous Monday for a Monday-start week', () => {
    expect(computeWeekRange('2025-05-04', 0)).toEqual({
      weekStart: '2025-04-28',
      weekEnd: '2025-05-05',
    });
  });

  test('a Saturday start keeps a Saturday', () => {
    expect(computeWeekRange('2025-05-03', 5)).toEqual({
      weekStart: '2025-05-03',
      weekEnd: '2025-05-10',
    });
  });

  test('the window crosses month boundaries', () => {
    expect(computeWeekRange('2025-05-01', 0)).toEqual({
      weekStart: '2025-04-28',
      weekEnd: '2025-05-05',
    });
  });
});

describe('buildWorkingLocationSearchParams (res_users.py:33-40)', () => {
  test('the week is serialized as midnight datetimes with a Z suffix', () => {
    expect(
      buildWorkingLocationSearchParams({ weekStart: '2025-04-28', weekEnd: '2025-05-05' }),
    ).toEqual({
      timeMin: '2025-04-28T00:00:00Z',
      timeMax: '2025-05-05T00:00:00Z',
      eventTypes: ['workingLocation'],
      singleEvents: true,
    });
  });
});
