import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_LATE_PAYMENT_PENALTIES_RATE,
  floatRound,
  formatLangNumber,
  formatPenaltyRate,
  roundRate,
} from '@odoo/addon-l10n-fr-pdp-penalty-rate';

describe('floatRound', () => {
  // Values chosen around IEEE-754 tie cases, including Odoo's own 2.675
  // example (odoo/tools/float_utils.py:121-132).
  test('rounds HALF-UP by default, away from zero', () => {
    expect(floatRound(12.345, 2)).toBe(12.35);
    expect(floatRound(10.005, 2)).toBe(10.01);
    expect(floatRound(1.005, 2)).toBe(1.01);
    expect(floatRound(2.675, 2)).toBe(2.68);
    expect(floatRound(12.344, 2)).toBe(12.34);
    expect(floatRound(-12.345, 2)).toBe(-12.35);
    expect(floatRound(2.5, 0)).toBe(3);
    expect(floatRound(-2.5, 0)).toBe(-3);
  });

  test('rounds HALF-EVEN when asked', () => {
    expect(floatRound(2.5, 0, 'HALF-EVEN')).toBe(2);
    expect(floatRound(3.5, 0, 'HALF-EVEN')).toBe(4);
    expect(floatRound(-2.5, 0, 'HALF-EVEN')).toBe(-2);
    // 2.675 is a tie at 267.5; 268 is the even neighbour.
    expect(floatRound(2.675, 2, 'HALF-EVEN')).toBe(2.68);
  });

  test('rounds HALF-DOWN, UP and DOWN', () => {
    expect(floatRound(2.5, 0, 'HALF-DOWN')).toBe(2);
    expect(floatRound(2.1, 0, 'UP')).toBe(3);
    expect(floatRound(-2.1, 0, 'UP')).toBe(-3);
    expect(floatRound(2.9, 0, 'DOWN')).toBe(2);
    expect(floatRound(-2.9, 0, 'DOWN')).toBe(-2);
  });

  test('zero stays zero', () => {
    expect(floatRound(0, 2)).toBe(0);
  });
});

describe('roundRate', () => {
  test('uses the 2-decimal field precision', () => {
    expect(roundRate(12.345)).toBe(12.35);
    expect(roundRate(12.4)).toBe(12.4);
  });

  test('the addon default rate is 10', () => {
    expect(DEFAULT_LATE_PAYMENT_PENALTIES_RATE).toBe(10);
  });
});

describe('formatPenaltyRate', () => {
  // The digits decision comes from account_move.py:47,68:
  // digits=0 if rate.is_integer() else 2.
  test('drops decimals for an integral rate', () => {
    expect(formatPenaltyRate(10)).toBe('10');
    expect(formatPenaltyRate(10.0)).toBe('10');
  });

  test('keeps two decimals otherwise', () => {
    expect(formatPenaltyRate(12.4)).toBe('12.40');
    expect(formatPenaltyRate(12.15)).toBe('12.15');
    expect(formatPenaltyRate(12.345)).toBe('12.35');
    expect(formatPenaltyRate(12.344)).toBe('12.34');
  });

  test('honours separators and grouping', () => {
    expect(formatPenaltyRate(1234.5)).toBe('1,234.50');
    expect(
      formatPenaltyRate(12.4, {
        decimalSeparator: ',',
        thousandsSeparator: '.',
      }),
    ).toBe('12,40');
  });
});

describe('formatLangNumber', () => {
  test('formats with fixed digits and grouping', () => {
    expect(formatLangNumber(1234.5, 2)).toBe('1,234.50');
    expect(formatLangNumber(1234.5, 2, { grouping: false })).toBe('1234.50');
    expect(formatLangNumber(-1234.5, 2)).toBe('-1,234.50');
    expect(formatLangNumber(10.4, 0)).toBe('10');
  });
});
