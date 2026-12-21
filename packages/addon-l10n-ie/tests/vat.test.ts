import { describe, expect, test } from 'bun:test';

import {
  calcIeVatCheckDigit,
  checkIeVat,
  compactIeVat,
  convertIeVat,
  validateIeVat,
} from '@odoo/addon-l10n-ie';

describe('IE VAT validation (stdnum ie/vat.py through base check_vat_ie)', () => {
  test('valid numbers from the stdnum examples and the IE demo company', () => {
    for (const vat of ['IE 6433435F', 'IE 6433435OA', '6433435FW', '8D79739I', 'IE1519572A']) {
      expect(checkIeVat(vat)).toBe(true);
      expect(validateIeVat(vat)).toBe('valid');
    }
  });

  test('separators and case are ignored', () => {
    expect(compactIeVat('ie 643-3435f')).toBe('6433435F');
    expect(checkIeVat('ie 643-3435f')).toBe(true);
  });

  test('invalid check digit', () => {
    expect(validateIeVat('6433435E')).toBe('invalid_checksum');
    expect(checkIeVat('6433435E')).toBe(false);
  });

  test('invalid old-style format', () => {
    expect(validateIeVat('8?79739J')).toBe('invalid_format');
    expect(checkIeVat('8?79739J')).toBe(false);
  });

  test('invalid length', () => {
    expect(validateIeVat('1234567')).toBe('invalid_length');
    expect(validateIeVat('')).toBe('invalid_length');
    expect(checkIeVat('')).toBe(false);
  });

  test('check digit calculation', () => {
    expect(calcIeVatCheckDigit('6433435')).toBe('F');
    // An 8th character is weighted by 9: alphabet index of 'O' is 15.
    expect(calcIeVatCheckDigit('6433435O')).toBe('C');
    // A tail character outside the alphabet has no check digit.
    expect(calcIeVatCheckDigit('64334358')).toBeNull();
  });

  test('old-style conversion', () => {
    expect(convertIeVat('1F23456T')).toBe('0234561T');
    expect(convertIeVat('IE6433435F')).toBe('6433435F');
  });
});
