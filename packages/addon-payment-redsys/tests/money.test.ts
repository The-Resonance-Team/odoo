import { describe, expect, test } from 'bun:test';

import { toMajorCurrencyUnits, toMinorCurrencyUnits } from '@odoo/addon-payment-redsys';

// Source: addons/payment/utils.py:146-188 with odoo/tools/float_utils.py.
describe('currency unit conversion', () => {
  test('to_minor_currency_units truncates toward zero after the epsilon fix', () => {
    expect(toMinorCurrencyUnits(1111.11, 2)).toBe(111111);
    expect(toMinorCurrencyUnits(10, 2)).toBe(1000);
    expect(toMinorCurrencyUnits(1.005, 2)).toBe(100);
    expect(toMinorCurrencyUnits(-1.005, 2)).toBe(-100);
    expect(toMinorCurrencyUnits(100, 0)).toBe(100);
    expect(toMinorCurrencyUnits(0, 2)).toBe(0);
  });

  test('to_major_currency_units rounds half up to an integer then scales', () => {
    expect(toMajorCurrencyUnits(111111, 2)).toBe(1111.11);
    expect(toMajorCurrencyUnits(111110.99999999999, 2)).toBe(1111.11);
    expect(toMajorCurrencyUnits(2.5, 0)).toBe(3);
    expect(toMajorCurrencyUnits(-2.5, 0)).toBe(-3);
    expect(toMajorCurrencyUnits(100, 0)).toBe(100);
  });
});
