import { describe, expect, test } from 'bun:test';

import { toMajorCurrencyUnits, toMinorCurrencyUnits } from '@odoo/addon-payment-razorpay';

// payment/utils.py:101-159 (Odoo 20 @ 67611077d3ee).
describe('toMinorCurrencyUnits', () => {
  test('rounds DOWN after scaling', () => {
    expect(toMinorCurrencyUnits(1111.11, 2)).toBe(111111);
    expect(toMinorCurrencyUnits(1.999, 2)).toBe(199);
    expect(toMinorCurrencyUnits(100.5, 0)).toBe(100);
    expect(toMinorCurrencyUnits(0, 2)).toBe(0);
  });

  test('keeps the sign by truncating toward zero', () => {
    expect(toMinorCurrencyUnits(-1.999, 2)).toBe(-199);
  });

  test('the epsilon correction avoids a binary underflow', () => {
    // 1111.11 * 100 is 111110.99999999999 in binary floating point.
    expect(1111.11 * 100).toBeLessThan(111111);
    expect(toMinorCurrencyUnits(1111.11, 2)).toBe(111111);
  });
});

describe('toMajorCurrencyUnits', () => {
  test('rounds HALF-UP to an integer then divides', () => {
    expect(toMajorCurrencyUnits(111111, 2)).toBeCloseTo(1111.11, 10);
    expect(toMajorCurrencyUnits(199, 2)).toBeCloseTo(1.99, 10);
    expect(toMajorCurrencyUnits(1005, 0)).toBe(1005);
    expect(toMajorCurrencyUnits(150, 2)).toBeCloseTo(1.5, 10);
  });
});
