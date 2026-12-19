import { describe, expect, test } from 'bun:test';

import { stripeDecimalNumber, toMajorCurrencyUnits, toMinorCurrencyUnits } from '../index';

// Odoo 20 source: addons/payment/utils.py:146-191 used with
// addons/payment_stripe/const.py:137-145.

const USD = { name: 'USD', decimalPlaces: 2 };
const ISK = { name: 'ISK', decimalPlaces: 0 };
const MGA = { name: 'MGA', decimalPlaces: 2 };

describe('Stripe currency decimals (const.py:137-145)', () => {
  test('a normal currency uses its own decimal places', () => {
    expect(stripeDecimalNumber(USD)).toBe(2);
  });

  test('Stripe overrides ISK and MGA', () => {
    expect(stripeDecimalNumber(ISK)).toBe(2);
    expect(stripeDecimalNumber(MGA)).toBe(0);
  });
});

describe('toMinorCurrencyUnits (payment utils.py:168-191)', () => {
  test('scales and rounds DOWN', () => {
    expect(toMinorCurrencyUnits(12.34, USD)).toBe(1234);
    expect(toMinorCurrencyUnits(12.345, USD)).toBe(1234);
    expect(toMinorCurrencyUnits(1.999, USD)).toBe(199);
  });

  test('applies the Stripe decimal override', () => {
    expect(toMinorCurrencyUnits(1.005, ISK)).toBe(100);
    expect(toMinorCurrencyUnits(12.9, MGA)).toBe(12);
  });

  test('never returns negative zero', () => {
    expect(Object.is(toMinorCurrencyUnits(-0, USD), -0)).toBe(false);
  });
});

describe('toMajorCurrencyUnits (payment utils.py:146-165)', () => {
  test('rounds the minor amount and divides', () => {
    expect(toMajorCurrencyUnits(1234, USD)).toBe(12.34);
    expect(toMajorCurrencyUnits(1234.6, USD)).toBe(12.35);
    expect(toMajorCurrencyUnits(1234, ISK)).toBe(12.34);
  });
});
