import { describe, expect, test } from 'bun:test';

import { arabicNumeralSpacing } from '@odoo/addon-l10n-gcc-invoice';

describe('arabicNumeralSpacing (l10n_gcc_invoice product.py:11-24)', () => {
  test('doubles the space between a numeral and an Arabic character', () => {
    expect(arabicNumeralSpacing('Chair 2 كبير')).toBe('Chair 2  كبير');
  });

  test('replaces every occurrence', () => {
    expect(arabicNumeralSpacing('Chair 2 كبير 3 كبير')).toBe('Chair 2  كبير 3  كبير');
  });

  test('leaves an already doubled space alone', () => {
    expect(arabicNumeralSpacing('Chair 2  كبير')).toBe('Chair 2  كبير');
  });

  test('a tab counts as the separating whitespace and becomes two spaces', () => {
    expect(arabicNumeralSpacing('2\tكبير')).toBe('2  كبير');
  });

  test('a non-breaking space counts as whitespace', () => {
    expect(arabicNumeralSpacing('2\u00a0كبير')).toBe('2  كبير');
  });

  test('the C0 separators Python treats as whitespace count too', () => {
    expect(arabicNumeralSpacing('2\u001cكبير')).toBe('2  كبير');
  });

  test('a right-to-left mark is not whitespace', () => {
    expect(arabicNumeralSpacing('2\u200fكبير')).toBe('2\u200fكبير');
  });

  test('a non-Arabic character after the space is untouched', () => {
    expect(arabicNumeralSpacing('2 chairs')).toBe('2 chairs');
  });

  test('a character outside the Arabic range is untouched', () => {
    expect(arabicNumeralSpacing('2\u0700')).toBe('2\u0700');
  });

  test('non-decimal digits are not numerals for Python \\d', () => {
    expect(arabicNumeralSpacing('² كبير')).toBe('² كبير');
  });

  test('Arabic-Indic digits are decimal digits', () => {
    expect(arabicNumeralSpacing('٢ كبير')).toBe('٢  كبير');
  });

  test('an empty name stays empty', () => {
    expect(arabicNumeralSpacing('')).toBe('');
  });
});
