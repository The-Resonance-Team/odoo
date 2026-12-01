// `_distribute_delta_amount_smoothly` (account_tax.py:1836-1938). The expected arrays were produced by
// calling Odoo 20's own method (commit 67611077d3ee, python:3.12 image of scripts/Dockerfile) on each input
// and are compared with Object.is.
import { describe, expect, test } from 'bun:test';

import { distributeDeltaAmountSmoothly } from '@odoo/pkg-tax';

// [precisionDigits, delta, factors, allowNegativeFactors, expected]
const cases: [number, number, number[], boolean, number[]][] = [
  [3, 0.03, [0.4, 0.3, 0.3], false, [0.012, 0.009000000000000001, 0.009000000000000001]],
  [2, 0.01, [1.0, 1.0, 1.0], false, [0.01, 0.0, 0.0]],
  [2, 0.02, [1.0, 1.0, 1.0], false, [0.01, 0.01, 0.0]],
  [2, -0.03, [5.0, 5.0, 5.0, 1.0], false, [-0.01, -0.01, -0.01, 0.0]],
  [2, 0.05, [3.0, -1.0, 2.0, -1.0], true, [0.05, -0.02, 0.03, -0.01]],
  [2, 0.05, [3.0, -1.0, 2.0, -1.0], false, [0.02, 0.01, 0.01, 0.01]],
  [2, 0.04, [0.0, 0.0], false, [0.0, 0.0]],
  [2, 0.0, [1.0], false, [0.0]],
  [2, 0.004, [1.0], false, [0.0]],
  [0, 3.0, [0.5, 0.25, 0.25], false, [2.0, 1.0, 0.0]],
  [2, 0.07, [-1.0, -3.0, -1.0], true, [-0.01, -0.05, -0.01]],
  [
    3,
    0.0105,
    [0.3333333333333333, 0.3333333333333333, 0.3333333333333333],
    false,
    [0.004, 0.003, 0.003],
  ],
  [2, 0.03, [0.30000000000000004, 0.3, 0.3, 0.1], false, [0.01, 0.01, 0.01, 0.0]],
  [2, 0.01, [-0.0, 0.0], false, [0.0, 0.0]],
  [2, 0.05, [1.0, -1.0], true, [0.0, 0.0]],
];

describe('distributeDeltaAmountSmoothly', () => {
  cases.forEach(([digits, delta, factors, allowNegative, expected], i) => {
    test(`case ${i}: ${delta} over [${factors.join(', ')}] at ${digits} digits`, () => {
      const got = distributeDeltaAmountSmoothly(digits, delta, factors, allowNegative);
      expect(got.length).toBe(expected.length);
      expected.forEach((want, j) => expect(Object.is(got[j], want)).toBe(true));
    });
  });

  test('docstring example: 0.03 over 0.4, 0.3, 0.3 at 3 digits', () => {
    expect(distributeDeltaAmountSmoothly(3, 0.03, [0.4, 0.3, 0.3])).toEqual([
      0.012, 0.009000000000000001, 0.009000000000000001,
    ]);
  });

  test('equal factors: ties keep the original index order', () => {
    expect(distributeDeltaAmountSmoothly(2, 0.01, [1, 1, 1])).toEqual([0.01, 0, 0]);
    expect(distributeDeltaAmountSmoothly(2, 0.02, [1, 1, 1])).toEqual([0.01, 0.01, 0]);
  });

  test('no factors give an empty list, a zero delta gives zeros', () => {
    expect(distributeDeltaAmountSmoothly(2, 0.5, [])).toEqual([]);
    expect(distributeDeltaAmountSmoothly(2, 0.004, [1, 2])).toEqual([0, 0]);
  });

  test('a precision outside 0 to 16 digits throws', () => {
    expect(() => distributeDeltaAmountSmoothly(17, 1, [1])).toThrow(/precision_digits/);
    expect(() => distributeDeltaAmountSmoothly(-1, 1, [1])).toThrow(/precision_digits/);
    expect(() => distributeDeltaAmountSmoothly(1.5, 1, [1])).toThrow(/precision_digits/);
  });
});
