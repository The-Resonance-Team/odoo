import { describe, expect, it } from 'bun:test';

import {
  compareCurrencyAmounts,
  convert,
  convertUnrounded,
  isCurrencyZero,
  roundCurrency,
} from '../index';
import { floatRound } from '../float-round';

// The res.currency helpers are one-line compositions of floatRound/floatCompare/
// floatIsZero (already vector-verified against Odoo 20 in this package). These
// cases pin the composition: expected values come from those verified
// primitives, not from a new Odoo run.
const AAA = 1n;
const BBB = 2n;
const ROOT = 10n;
const DAY = '2026-06-15';

describe('res.currency helpers', () => {
  it('roundCurrency is float_round at the currency rounding', () => {
    expect(roundCurrency(1.005, 0.01)).toBe(1.01);
    expect(roundCurrency(2.675, 0.01)).toBe(2.68);
    expect(roundCurrency(0.004, 0.01)).toBe(0);
    expect(roundCurrency(1.11, 0.05)).toBe(1.1);
    expect(roundCurrency(10.5, 0.05)).toBe(10.5);
    expect(Object.is(roundCurrency(-0.005, 0.05), -0)).toBe(true);
    for (const value of [1.005, 2.675, -0.005, 0.004, 0.006]) {
      expect(roundCurrency(value, 0.01)).toBe(floatRound(value, { precisionRounding: 0.01 }));
    }
  });

  it('compareCurrencyAmounts rounds both sides first', () => {
    expect(compareCurrencyAmounts(1.432, 1.431, 0.01)).toBe(0);
    expect(compareCurrencyAmounts(0.006, 0.002, 0.01)).toBe(1);
    expect(compareCurrencyAmounts(0.002, 0.006, 0.01)).toBe(-1);
    expect(compareCurrencyAmounts(-1, 1, 0.01)).toBe(-1);
  });

  it('isCurrencyZero rounds the difference, unlike compare', () => {
    expect(isCurrencyZero(0.004, 0.01)).toBe(true);
    expect(isCurrencyZero(0.006, 0.01)).toBe(false);
    // The documented asymmetry: 0.006 - 0.002 = 0.004 is zero, but the
    // rounded values 0.01 and 0.00 differ.
    expect(isCurrencyZero(0.006 - 0.002, 0.01)).toBe(true);
    expect(compareCurrencyAmounts(0.006, 0.002, 0.01)).not.toBe(0);
  });

  it('convert is convertUnrounded rounded to the target currency', () => {
    const rows = [{ currency: AAA, company: null, day: DAY, rate: 0.3333 }];
    expect(convert(10, AAA, BBB, rows, ROOT, DAY, 0.01)).toBe(
      roundCurrency(convertUnrounded(10, AAA, BBB, rows, ROOT, DAY), 0.01),
    );
    // A zero amount is 0.0 without touching the rates.
    expect(convert(0, AAA, BBB, [], ROOT, DAY, 0.01)).toBe(0);
    // Same currency: the amount itself, rounded.
    expect(convert(3.333, AAA, AAA, rows, ROOT, DAY, 0.01)).toBe(3.33);
  });
});
