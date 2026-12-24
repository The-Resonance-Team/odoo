import { describe, expect, test } from 'bun:test';

import {
  splitPartnerName,
  toMajorCurrencyUnits,
  toMinorCurrencyUnits,
} from '@odoo/addon-payment-worldline';

describe('payment_utils.to_minor_currency_units (payment/utils.py)', () => {
  test('scales by the currency decimal places', () => {
    expect(toMinorCurrencyUnits(1111.11, 2)).toBe(111111);
    expect(toMinorCurrencyUnits(10, 0)).toBe(10);
    expect(toMinorCurrencyUnits(1.234, 3)).toBe(1234);
  });

  test('rounds DOWN at the minor unit', () => {
    expect(toMinorCurrencyUnits(1.999, 2)).toBe(199);
    expect(toMinorCurrencyUnits(-1.999, 2)).toBe(-199);
  });
});

describe('payment_utils.to_major_currency_units (payment/utils.py)', () => {
  test('divides by the currency decimal places', () => {
    expect(toMajorCurrencyUnits(111111, 2)).toBe(1111.11);
    expect(toMajorCurrencyUnits(111111, 0)).toBe(111111);
    expect(toMajorCurrencyUnits(1005, 2)).toBe(10.05);
  });

  test('rounds the minor amount to an integer first', () => {
    expect(toMajorCurrencyUnits(100.6, 2)).toBe(1.01);
  });
});

describe('payment_utils.split_partner_name (payment/utils.py)', () => {
  test('the last word is the surname', () => {
    expect(splitPartnerName('John Doe')).toEqual(['John', 'Doe']);
    expect(splitPartnerName('John Ronald Reuel Tolkien')).toEqual(['John Ronald Reuel', 'Tolkien']);
  });

  test('a single word is the first name', () => {
    expect(splitPartnerName('Cher')).toEqual(['Cher', '']);
  });

  test('extra whitespace is ignored', () => {
    expect(splitPartnerName('  John   Doe  ')).toEqual(['John', 'Doe']);
  });

  test('an empty name gives two empty strings', () => {
    expect(splitPartnerName('')).toEqual(['', '']);
  });
});
