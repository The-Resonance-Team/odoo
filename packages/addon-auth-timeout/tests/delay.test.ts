import { describe, expect, test } from 'bun:test';

import { DELAY_UNITS, humanReadableDelay, humanReadableDelayToMinutes } from '../index';

// Odoo 20 source: odoo-old/addons/auth_timeout/models/res_groups.py:6-30.

describe('humanReadableDelay (res_groups.py:6-14)', () => {
  test('a falsy delay stays in minutes', () => {
    expect(humanReadableDelay(0)).toEqual([0, 'minutes']);
  });

  test('a delay divisible by a day is shown in days', () => {
    expect(humanReadableDelay(1440)).toEqual([1, 'days']);
    expect(humanReadableDelay(2880)).toEqual([2, 'days']);
  });

  test('a delay divisible by an hour is shown in hours', () => {
    expect(humanReadableDelay(60)).toEqual([1, 'hours']);
    expect(humanReadableDelay(1500)).toEqual([25, 'hours']);
  });

  test('any other delay stays in minutes', () => {
    expect(humanReadableDelay(15)).toEqual([15, 'minutes']);
    expect(humanReadableDelay(90)).toEqual([90, 'minutes']);
  });
});

describe('humanReadableDelayToMinutes (res_groups.py:17-23)', () => {
  test('days and hours are converted, minutes are kept', () => {
    expect(humanReadableDelayToMinutes(2, 'days')).toBe(2880);
    expect(humanReadableDelayToMinutes(3, 'hours')).toBe(180);
    expect(humanReadableDelayToMinutes(7, 'minutes')).toBe(7);
  });

  test('round-trips the readable delay', () => {
    for (const minutes of [15, 60, 90, 1440, 2880]) {
      const [delay, unit] = humanReadableDelay(minutes);
      expect(humanReadableDelayToMinutes(delay, unit)).toBe(minutes);
    }
  });
});

describe('DELAY_UNITS (res_groups.py:26-30)', () => {
  test('the selection values are minutes, hours and days', () => {
    expect(DELAY_UNITS).toEqual(['minutes', 'hours', 'days']);
  });
});
