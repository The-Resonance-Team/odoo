// Zip range helpers of account/models/partner.py: `_convert_zip_values` (:194-201), `_check_zip`
// (:119-124, ported from test_fiscal_position_constraint) and the zip validator (:236-239).
// Python strings are code points, so the cases include non-BMP characters where UTF-16 differs.
import { describe, expect, test } from 'bun:test';

import { convertZipValues, isValidZipRange, zipInRange } from '@odoo/pkg-tax/fiscal-position';

describe('convertZipValues', () => {
  test.each([
    ['9', '10', '09', '10'],
    ['1', '12345', '00001', '12345'],
    ['0', '5000', '0000', '5000'],
    ['12345', '1', '12345', '00001'],
    ['SW1A', '9', 'SW1A', '0009'],
    [' 12', '5', ' 12', '005'],
    ['12 ', '5 ', '12 ', '5 '],
    ['٣', '12', '0٣', '12'],
    ['１２', '5', '１２', '05'],
    ['²', '10', '0²', '10'],
    ['①', '12', '0①', '12'],
    ['½', '12', '½', '12'],
    ['Ⅳ', '12', 'Ⅳ', '12'],
  ])('(%p, %p) -> (%p, %p)', (zipFrom, zipTo, expectedFrom, expectedTo) => {
    expect(convertZipValues(zipFrom, zipTo)).toEqual([expectedFrom, expectedTo]);
  });

  test('a non-BMP digit is one code point: padded to the code point length', () => {
    expect(convertZipValues('𝟏', '12')).toEqual(['0𝟏', '12']);
    expect(convertZipValues('𝟏𝟐𝟑', '5')).toEqual(['𝟏𝟐𝟑', '005']);
  });

  test('an empty end leaves both unchanged; defaults are empty', () => {
    expect(convertZipValues('', '123')).toEqual(['', '123']);
    expect(convertZipValues('1', '')).toEqual(['1', '']);
    expect(convertZipValues()).toEqual(['', '']);
  });
});

describe('isValidZipRange (test_fiscal_position_constraint)', () => {
  test('one end only is invalid, both or none is valid', () => {
    expect(isValidZipRange('123', undefined)).toBe(false);
    expect(isValidZipRange('123', '')).toBe(false);
    expect(isValidZipRange('', '456')).toBe(false);
    expect(isValidZipRange(null, '456')).toBe(false);
    expect(isValidZipRange('123', '456')).toBe(true);
    expect(isValidZipRange('', '')).toBe(true);
    expect(isValidZipRange(null, null)).toBe(true);
  });

  test('the start must not be above the end, by code point', () => {
    expect(isValidZipRange('456', '123')).toBe(false);
    expect(isValidZipRange('1234', '1234')).toBe(true);
    expect(isValidZipRange('\uffff', '\u{10000}')).toBe(true);
    expect(isValidZipRange('\u{10000}', '\uffff')).toBe(false);
  });
});

describe('zipInRange', () => {
  test('no range when either end is empty', () => {
    expect(zipInRange(null, '5000', null)).toBe(true);
    expect(zipInRange('1000', '', 'x')).toBe(true);
  });

  test('a range needs a non-empty zip', () => {
    expect(zipInRange('1000', '5000', null)).toBe(false);
    expect(zipInRange('1000', '5000', '')).toBe(false);
  });

  test('raw lexicographic comparison, inclusive, no padding, trim or case fold', () => {
    expect(zipInRange('1000', '5000', '1000')).toBe(true);
    expect(zipInRange('1000', '5000', '5000')).toBe(true);
    expect(zipInRange('1000', '5000', '12345')).toBe(true);
    expect(zipInRange('1000', '5000', '9')).toBe(false);
    expect(zipInRange('1000', '5000', ' 1234')).toBe(false);
    expect(zipInRange('1000', '5000', '1234 ')).toBe(true);
    expect(zipInRange('SW1A', 'SW1Z', 'sw1b')).toBe(false);
    expect(zipInRange('SW1A', 'SW1Z', 'SW1B')).toBe(true);
  });

  test('code point order above the BMP (UTF-16 code units would differ)', () => {
    expect(zipInRange('\ue000', '\u{10ffff}', '\u{10000}')).toBe(true);
    expect(zipInRange('\ue000', '\u{10000}', '\uffff')).toBe(true);
    expect(zipInRange('\ue000', '\uffff', '\u{10000}')).toBe(false);
    expect(zipInRange('\uffff', '\u{10ffff}', '😀')).toBe(true);
  });
});
