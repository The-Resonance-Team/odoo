import { describe, expect, test } from 'bun:test';
import {
  formatAddress,
  formatAlphanumeric,
  formatDate,
  formatFloat,
  formatMonetary,
  formatNumbers,
  formatNumbersTwo,
  formatPhone,
  formatUom,
  getFormatters,
} from '@odoo/addon-l10n-it-edi';

describe('FatturaPA formatters', () => {
  test('format_alphanumeric keeps latin-1 and truncates', () => {
    expect(formatAlphanumeric('abc')).toBe('abc');
    expect(formatAlphanumeric('caffè')).toBe('caffè');
    expect(formatAlphanumeric('€ 10')).toBe('? 10');
    expect(formatAlphanumeric('abcdef', 3)).toBe('abc');
    expect(formatAlphanumeric('abcdef', -2)).toBe('ef');
    expect(formatAlphanumeric('')).toBe(false);
  });

  test('format_date prints the Italian standard date', () => {
    expect(formatDate(new Date(2022, 2, 24))).toBe('2022-03-24');
    expect(formatDate(null, new Date(2024, 0, 5))).toBe('2024-01-05');
  });

  test('format_monetary uses float_repr with at most two decimals', () => {
    expect(formatMonetary(1.234, 2)).toBe('1.23');
    expect(formatMonetary(1.5, 2)).toBe('1.50');
    // currency decimal places below two win
    expect(formatMonetary(1.5, 0)).toBe('2');
  });

  test('format_float follows %.*f with -0.0 normalized', () => {
    expect(formatFloat(null, 2)).toBe(null);
    expect(formatFloat(false, 2)).toBe(null);
    expect(formatFloat(2.5, 0)).toBe('2');
    expect(formatFloat(3.5, 0)).toBe('4');
    expect(formatFloat(0.125, 2)).toBe('0.12');
    expect(formatFloat(0.135, 2)).toBe('0.14');
    expect(formatFloat(-0.0001, 2)).toBe('0.00');
    expect(formatFloat(1, 2)).toBe('1.00');
  });

  test('format_numbers keeps between 2 and 8 decimals', () => {
    expect(formatNumbers(1)).toBe('1.00');
    expect(formatNumbers(1.5)).toBe('1.50');
    expect(formatNumbers(1.234)).toBe('1.234');
    expect(formatNumbers(1.234567890123)).toBe('1.23456789');
    // Python str(1e-05) has no decimal point: it falls back to %.02f
    expect(formatNumbers(1e-5)).toBe('0.00');
  });

  test('format_numbers_two always has two decimals', () => {
    expect(formatNumbersTwo(1)).toBe('1.00');
    expect(formatNumbersTwo(0.125)).toBe('0.12');
  });

  test('format_phone strips separators and bounds the length', () => {
    expect(formatPhone('012 345.67/89')).toBe('0123456789');
    expect(formatPhone('1234')).toBe(false);
    expect(formatPhone('1234567890123')).toBe(false);
    expect(formatPhone(false)).toBe(false);
  });

  test('format_address joins street and street2 within 60 characters', () => {
    expect(formatAddress('Via Roma 1', 'Milano')).toBe('Via Roma 1 Milano');
    expect(formatAddress('Via Roma 1', null)).toBe('Via Roma 1');
    const longStreet = 'x'.repeat(70);
    expect(formatAddress(longStreet, 'Milano')).toBe('x'.repeat(60));
  });

  test('format_uom normalizes unicode', () => {
    expect(formatUom('m²')).toBe('m2');
    expect(formatUom('m³')).toBe('m3');
    expect(formatUom('kg', 2)).toBe('kg');
    expect(formatUom(false)).toBe(false);
  });

  test('getFormatters exposes the nine template helpers', () => {
    expect(Object.keys(getFormatters()).sort()).toEqual([
      'formatAddress',
      'formatAlphanumeric',
      'formatDate',
      'formatFloat',
      'formatMonetary',
      'formatNumbers',
      'formatNumbersTwo',
      'formatPhone',
      'formatUom',
    ]);
  });
});
