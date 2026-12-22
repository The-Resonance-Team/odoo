import { describe, expect, test } from 'bun:test';

import { greekVatCheckDigit, greekVatCompact, isValidGreekVat } from '@odoo/addon-l10n-gr-edi';

// Expected values transcribed from stdnum.gr.vat's own doctests; the addon
// only calls compact (account_edi_xml_ubl_gr.py:19 and :84).

describe('greekVatCompact', () => {
  test('pads the old 8-digit format', () => {
    expect(greekVatCompact('GR 23456783')).toBe('023456783');
  });

  test('strips EL/GR, separators and surrounding spaces', () => {
    expect(greekVatCompact('EL 094259216 ')).toBe('094259216');
    expect(greekVatCompact('el-094.259/216')).toBe('094259216');
    expect(greekVatCompact('gr:094259216')).toBe('094259216');
  });

  test('keeps an unprefixed 9-digit number', () => {
    expect(greekVatCompact('094259216')).toBe('094259216');
  });

  test('empty input yields an empty string', () => {
    expect(greekVatCompact('')).toBe('');
    expect(greekVatCompact(null)).toBe('');
    expect(greekVatCompact(undefined)).toBe('');
  });
});

describe('greekVatCheckDigit', () => {
  test('computes the ninth digit', () => {
    expect(greekVatCheckDigit('09425921')).toBe('6');
    expect(greekVatCheckDigit('12345678')).toBe('3');
  });
});

describe('isValidGreekVat', () => {
  test('accepts a valid VAT', () => {
    expect(isValidGreekVat('EL 094259216')).toBe(true);
    expect(isValidGreekVat('094259216')).toBe(true);
  });

  test('rejects a wrong check digit', () => {
    expect(isValidGreekVat('EL 123456781')).toBe(false);
  });

  test('rejects a wrong length or non-digits', () => {
    expect(isValidGreekVat('123')).toBe(false);
    expect(isValidGreekVat('EL12345678A')).toBe(false);
    expect(isValidGreekVat('')).toBe(false);
  });
});
