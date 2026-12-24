import { describe, expect, test } from 'bun:test';

import { floatCompare, floatIsZero, floatRound } from '../index';

// Odoo 20 source: odoo-old/odoo/tools/float_utils.py float_round
// :100-161, float_is_zero :174-196, float_compare :217-249.
// Expected values were produced with the pinned source under Python.

describe('floatRound: HALF-UP with epsilon correction', () => {
  test('corrects binary representation errors at the tie', () => {
    expect(floatRound(2.675, 2)).toBe(2.68);
    expect(floatRound(1.005, 2)).toBe(1.01);
    expect(floatRound(0.005, 2)).toBe(0.01);
    expect(floatRound(3.655, 2)).toBe(3.66);
  });

  test('rounds half away from zero', () => {
    expect(floatRound(2.5, 0)).toBe(3);
    expect(floatRound(-2.5, 0)).toBe(-3);
    expect(floatRound(-1.005, 2)).toBe(-1.01);
    expect(floatRound(-0.005, 2)).toBe(-0.01);
  });

  test('rounds to arbitrary precision digits', () => {
    expect(floatRound(1.234, 1)).toBe(1.2);
    expect(floatRound(3.666666, 1)).toBe(3.7);
    expect(floatRound(3.665, 2)).toBe(3.67);
  });

  test('zero stays zero', () => {
    expect(floatRound(0, 2)).toBe(0);
    expect(Object.is(floatRound(0, 2), -0)).toBe(false);
  });
});

describe('floatIsZero', () => {
  test('values under the precision epsilon are zero', () => {
    expect(floatIsZero(0.001, 2)).toBe(true);
    expect(floatIsZero(0.004, 2)).toBe(true);
  });

  test('values at or over the precision epsilon are not zero', () => {
    expect(floatIsZero(0.01, 2)).toBe(false);
    expect(floatIsZero(0.005, 2)).toBe(false);
    expect(floatIsZero(0.006, 2)).toBe(false);
    expect(floatIsZero(-0.005, 2)).toBe(false);
  });
});

describe('floatCompare', () => {
  test('compares after rounding both sides', () => {
    expect(floatCompare(1.432, 1.431, 2)).toBe(0);
    expect(floatCompare(3.66, 3.66, 2)).toBe(0);
    expect(floatCompare(3.655, 3.66, 2)).toBe(0);
    expect(floatCompare(2.325, 2.33, 2)).toBe(0);
  });

  test('reports the rounded order', () => {
    expect(floatCompare(0.006, 0.002, 2)).toBe(1);
    expect(floatCompare(2.335, 2.33, 2)).toBe(1);
    expect(floatCompare(3.65, 3.66, 2)).toBe(-1);
    expect(floatCompare(1, 1, 2)).toBe(0);
  });
});
