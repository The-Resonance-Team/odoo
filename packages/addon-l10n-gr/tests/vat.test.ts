import { describe, expect, test } from 'bun:test';

import {
  checkGrVat,
  GR_VAT_TEST_NUMBERS,
  grVatCheckDigit,
  grVatCompact,
  isValidGrVat,
  validateGrVat,
} from '@odoo/addon-l10n-gr';

describe('Greek VAT (stdnum gr.vat + Odoo check_vat_gr)', () => {
  test('compact strips separators and the EL/GR prefix, and restores 8-digit leading zero', () => {
    // Vectors from the stdnum gr.vat docstring.
    expect(grVatCompact('GR 23456783')).toBe('023456783');
    expect(grVatCompact('EL 094259216 ')).toBe('094259216');
    expect(grVatCompact('el.094.259.216')).toBe('094259216');
    expect(grVatCompact('EL-094/259:216')).toBe('094259216');
    // stdnum strips surrounding whitespace only: an internal tab is not a separator.
    expect(grVatCompact('EL094259216\n')).toBe('094259216');
    expect(grVatCompact('EL\t094259216')).toBe('\t094259216');
  });

  test('check digit is (checksum * 2) % 11 % 10', () => {
    expect(grVatCheckDigit('09425921')).toBe('6');
    expect(grVatCheckDigit('12345678')).toBe('3');
    expect(() => grVatCheckDigit('0942592A')).toThrow('grVatCheckDigit expects digits only');
  });

  test('valid numbers: EL/GR prefixed and the Odoo partner test', () => {
    expect(isValidGrVat('EL094259216')).toBe(true);
    expect(isValidGrVat('094259216')).toBe(true);
    // res_partner test_gr_changes: GR123456783 is a valid number.
    expect(isValidGrVat('GR123456783')).toBe(true);
    expect(validateGrVat('GR123456783')).toEqual({ valid: true, compact: '123456783' });
  });

  test('invalid numbers: checksum, length and format', () => {
    // stdnum docstring: EL 123456781 has a bad check digit.
    expect(isValidGrVat('EL 123456781')).toBe(false);
    expect(validateGrVat('EL 123456781')).toEqual({ valid: false, compact: '123456781' });
    expect(isValidGrVat('1234567890')).toBe(false);
    expect(isValidGrVat('EL12345678A')).toBe(false);
  });

  test('the five Infile EDI test numbers pass checkGrVat even without a valid checksum', () => {
    expect(GR_VAT_TEST_NUMBERS).toHaveLength(5);
    for (const number of GR_VAT_TEST_NUMBERS) {
      expect(checkGrVat(number)).toBe(true);
    }
    // 047747270 is in the whitelist precisely because its checksum fails.
    expect(isValidGrVat('047747270')).toBe(false);
    expect(checkGrVat('EL 047 747 270')).toBe(true);
  });

  test('checkGrVat falls back to the stdnum check', () => {
    expect(checkGrVat('EL094259216')).toBe(true);
    expect(checkGrVat('EL123456781')).toBe(false);
  });
});
