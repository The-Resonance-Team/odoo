import { describe, expect, test } from 'bun:test';

import {
  adyenDecimalOverride,
  getAdyenCurrencyDecimals,
  getAdyenFormattedAmount,
  toMajorCurrencyUnits,
  toMinorCurrencyUnits,
} from '../index';

const EUR = { name: 'EUR', decimalPlaces: 2 };
const CLP = { name: 'CLP', decimalPlaces: 0 };
const JPY = { name: 'JPY', decimalPlaces: 0 };

describe('currency conversion', () => {
  test('the Odoo processing case: 1111.11 EUR is 111111 minor units', () => {
    // test_adyen.py test_processing_values asserts converted_amount = 111111.
    expect(toMinorCurrencyUnits(1111.11, 2)).toBe(111111);
  });

  test('minor units round DOWN, never up', () => {
    expect(toMinorCurrencyUnits(1.999, 2)).toBe(199);
    expect(toMinorCurrencyUnits(0.005, 2)).toBe(0);
    expect(toMinorCurrencyUnits(9.99, 2)).toBe(999);
  });

  test('major units keep the integer part of the minor amount', () => {
    expect(toMajorCurrencyUnits(111111, 2)).toBe(1111.11);
    expect(toMajorCurrencyUnits(1234, 0)).toBe(1234);
  });
});

describe('Adyen decimals', () => {
  test('Adyen overrides only the listed ISO codes', () => {
    expect(adyenDecimalOverride('CLP')).toBe(2);
    expect(adyenDecimalOverride('EUR')).toBeUndefined();
    expect(getAdyenCurrencyDecimals(CLP)).toBe(2);
    expect(getAdyenCurrencyDecimals(JPY)).toBe(0);
    expect(getAdyenCurrencyDecimals(EUR)).toBe(2);
  });
});

describe('getAdyenFormattedAmount', () => {
  // payment_provider.py:115-133.
  test('formats the amount with the Adyen decimals', () => {
    expect(getAdyenFormattedAmount(1111.11, EUR)).toEqual({ value: 111111, currency: 'EUR' });
    expect(getAdyenFormattedAmount(1111.11, CLP)).toEqual({ value: 111111, currency: 'CLP' });
    expect(getAdyenFormattedAmount(1111.11, JPY)).toEqual({ value: 1111, currency: 'JPY' });
  });

  test('falsy amounts and missing currencies keep Odoo short-circuit values', () => {
    expect(getAdyenFormattedAmount(1111.11, null)).toEqual({ value: null, currency: null });
    expect(getAdyenFormattedAmount(null, EUR)).toEqual({ value: null, currency: 'EUR' });
    expect(getAdyenFormattedAmount(0, EUR)).toEqual({ value: 0, currency: 'EUR' });
  });
});
