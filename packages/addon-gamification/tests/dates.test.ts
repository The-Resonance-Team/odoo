import { describe, expect, test } from 'bun:test';

import {
  addDays,
  addMonths,
  addYears,
  daysBetween,
  daysInMonth,
  firstDayOfMonth,
  lastDayOfMonth,
  mondayOfWeek,
  pythonRound,
  toDatetimeString,
  yesterday,
} from '../index';

// Odoo 20 source: odoo-old/addons/gamification/models/gamification_challenge.py,
// gamification_karma_tracking.py; CPython round for gamification_goal.py:77-89.

describe('pythonRound (CPython round semantics)', () => {
  test('rounds the exact binary double to two decimals', () => {
    // Values checked against CPython 3.12.
    expect(pythonRound(1 / 3, 2)).toBe(0.33);
    expect(pythonRound(2 / 3, 2)).toBe(0.67);
    expect(pythonRound(2.675, 2)).toBe(2.67);
    expect(pythonRound(1.005, 2)).toBe(1);
    expect(pythonRound(0.145, 2)).toBe(0.14);
    expect(pythonRound(0.285, 2)).toBe(0.28);
    expect(pythonRound(14.285714285714286, 2)).toBe(14.29);
  });

  test('ties round to even', () => {
    expect(pythonRound(2.5)).toBe(2);
    expect(pythonRound(3.5)).toBe(4);
    expect(pythonRound(-2.5)).toBe(-2);
    expect(pythonRound(0.5)).toBe(0);
    expect(pythonRound(1.5)).toBe(2);
  });

  test('negative ndigits round left of the decimal point', () => {
    expect(pythonRound(1234.5, -2)).toBe(1200);
    expect(pythonRound(1250, -2)).toBe(1200);
    expect(pythonRound(1350, -2)).toBe(1400);
  });

  test('zero keeps its sign and NaN is an error', () => {
    expect(Object.is(pythonRound(-0), -0)).toBe(true);
    expect(() => pythonRound(Number.NaN)).toThrow();
    expect(() => pythonRound(Number.POSITIVE_INFINITY)).toThrow();
  });
});

describe('date arithmetic (relativedelta semantics)', () => {
  test('month and year steps clamp to the target month', () => {
    expect(addMonths('2021-01-31', 1)).toBe('2021-02-28');
    expect(addMonths('2021-02-28', 1)).toBe('2021-03-28');
    expect(addMonths('2021-03-31', -1)).toBe('2021-02-28');
    expect(addMonths('2024-02-29', 1)).toBe('2024-03-29');
    expect(addYears('2024-02-29', 1)).toBe('2025-02-28');
    expect(addYears('2021-06-15', -1)).toBe('2020-06-15');
  });

  test('day steps cross month and year boundaries', () => {
    expect(addDays('2021-12-31', 1)).toBe('2022-01-01');
    expect(addDays('2021-03-01', -1)).toBe('2021-02-28');
    expect(yesterday('2024-03-01')).toBe('2024-02-29');
  });

  test('month bounds and week start', () => {
    expect(firstDayOfMonth('2021-06-15')).toBe('2021-06-01');
    expect(lastDayOfMonth('2021-06-15')).toBe('2021-06-30');
    expect(lastDayOfMonth('2021-02-15')).toBe('2021-02-28');
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(mondayOfWeek('2021-06-14')).toBe('2021-06-14');
    expect(mondayOfWeek('2021-06-15')).toBe('2021-06-14');
    expect(mondayOfWeek('2021-06-20')).toBe('2021-06-14');
    expect(mondayOfWeek('2021-06-21')).toBe('2021-06-21');
  });

  test('day differences and datetime strings', () => {
    expect(daysBetween('2021-06-01', '2021-06-15')).toBe(14);
    expect(daysBetween('2021-06-15', '2021-06-01')).toBe(-14);
    expect(toDatetimeString('2021-06-15')).toBe('2021-06-15 00:00:00');
  });
});
