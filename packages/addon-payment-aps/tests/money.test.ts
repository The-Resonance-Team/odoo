import { describe, expect, test } from 'bun:test';

import { toMajorCurrencyUnits, toMinorCurrencyUnits } from '@odoo/addon-payment-aps';

describe('to_minor_currency_units (payment/utils.py:168-190)', () => {
  test('two decimals', () => {
    expect(toMinorCurrencyUnits(1111.11, 2)).toBe(111111);
    expect(toMinorCurrencyUnits(0, 2)).toBe(0);
  });

  test('zero decimals keeps the amount', () => {
    expect(toMinorCurrencyUnits(42, 0)).toBe(42);
  });

  test('three decimals', () => {
    expect(toMinorCurrencyUnits(12.345, 3)).toBe(12345);
  });

  test('rounds DOWN, not half up', () => {
    expect(toMinorCurrencyUnits(1.999, 2)).toBe(199);
  });
});

describe('to_major_currency_units (payment/utils.py:146-166)', () => {
  test('two decimals', () => {
    expect(toMajorCurrencyUnits(111111, 2)).toBe(1111.11);
  });

  test('zero decimals rounds HALF-UP', () => {
    expect(toMajorCurrencyUnits(100.5, 0)).toBe(101);
    expect(toMajorCurrencyUnits(100.4, 0)).toBe(100);
  });

  test('three decimals', () => {
    expect(toMajorCurrencyUnits(12345, 3)).toBe(12.345);
  });

  test('the two conversions are inverse for exact minor amounts', () => {
    expect(toMinorCurrencyUnits(toMajorCurrencyUnits(1999, 2), 2)).toBe(1999);
  });
});
