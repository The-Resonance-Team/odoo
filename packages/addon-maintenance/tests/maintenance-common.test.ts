import { describe, expect, test } from 'bun:test';

import { pythonRound } from '../index';

// CPython round() on a float: ties to even over the exact binary value, then
// the nearest double to the rounded decimal. Odoo calls it in
// maintenance.py:353-359 (_compute_duration).

describe('pythonRound', () => {
  test('ties round to even', () => {
    expect(pythonRound(2.5, 0)).toBe(2);
    expect(pythonRound(3.5, 0)).toBe(4);
    expect(pythonRound(0.5, 0)).toBe(0);
  });

  test('the exact binary value decides, not the decimal look', () => {
    // 2.675 is 2.67499999... in binary, so CPython gives 2.67.
    expect(pythonRound(2.675, 2)).toBe(2.67);
    // 0.005 is 0.005000000000000000104..., so CPython gives 0.01.
    expect(pythonRound(0.005, 2)).toBe(0.01);
    expect(pythonRound(0.015, 2)).toBe(0.01);
  });

  test('ordinary values', () => {
    expect(pythonRound(1.005, 2)).toBe(1);
    expect(pythonRound(1.2345, 2)).toBe(1.23);
    expect(pythonRound(-2.5, 0)).toBe(-2);
  });

  test('NaN and infinity raise like Python', () => {
    expect(() => pythonRound(Number.NaN, 2)).toThrow();
    expect(() => pythonRound(Number.POSITIVE_INFINITY, 2)).toThrow();
  });
});
