import { describe, expect, test } from 'bun:test';

import { floatIsZero, floatRound, jsonFloatRound } from '@odoo/addon-l10n-in';

describe('floatRound (odoo float_utils.float_round)', () => {
  test('HALF-UP is the default and fixes IEEE-754 ties with an epsilon', () => {
    expect(jsonFloatRound(2.675)).toBe(2.68);
    expect(jsonFloatRound(1.005)).toBe(1.01);
    expect(jsonFloatRound(-2.675)).toBe(-2.68);
    expect(jsonFloatRound(0)).toBe(0);
    expect(jsonFloatRound(1234.5678)).toBe(1234.57);
  });

  test('arbitrary rounding factors normalize and denormalize', () => {
    // The Odoo docstring example: float_round(1.3, precision_rounding=.5) == 1.5
    expect(floatRound(1.3, { precisionRounding: 0.5 })).toBe(1.5);
    expect(floatRound(1.1, { precisionRounding: 0.5 })).toBe(1.0);
    expect(floatRound(1234, { precisionRounding: 100 })).toBe(1200);
    expect(floatRound(1250, { precisionRounding: 100 })).toBe(1300);
  });

  test('the other rounding methods', () => {
    expect(floatRound(2.5, { precisionDigits: 0, roundingMethod: 'HALF-EVEN' })).toBe(2);
    expect(floatRound(3.5, { precisionDigits: 0, roundingMethod: 'HALF-EVEN' })).toBe(4);
    expect(floatRound(-2.5, { precisionDigits: 0, roundingMethod: 'HALF-EVEN' })).toBe(-2);
    expect(floatRound(2.5, { precisionDigits: 0, roundingMethod: 'HALF-DOWN' })).toBe(2);
    expect(floatRound(-2.5, { precisionDigits: 0, roundingMethod: 'HALF-DOWN' })).toBe(-2);
    expect(floatRound(1.1, { precisionDigits: 0, roundingMethod: 'UP' })).toBe(2);
    expect(floatRound(-1.1, { precisionDigits: 0, roundingMethod: 'UP' })).toBe(-2);
    expect(floatRound(1.9, { precisionDigits: 0, roundingMethod: 'DOWN' })).toBe(1);
    expect(floatRound(-1.9, { precisionDigits: 0, roundingMethod: 'DOWN' })).toBe(-1);
  });
});

describe('floatIsZero', () => {
  test('values that round to zero at the epsilon are zero', () => {
    expect(floatIsZero(0, 0.01)).toBe(true);
    expect(floatIsZero(0.004, 0.01)).toBe(true);
    expect(floatIsZero(-0.004, 0.01)).toBe(true);
    expect(floatIsZero(0.005, 0.01)).toBe(false);
    expect(floatIsZero(0.006, 0.01)).toBe(false);
    expect(floatIsZero(0.01, 0.01)).toBe(false);
  });
});
