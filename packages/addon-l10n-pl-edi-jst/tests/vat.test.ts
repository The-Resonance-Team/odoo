import { describe, expect, test } from 'bun:test';

import { vatCountryCode, vatNumber } from '@odoo/addon-l10n-pl-edi-jst';

describe('vatCountryCode (l10n_pl_edi account_move.py:143-146)', () => {
  test('the alphabetic prefix, null for domestic numbers', () => {
    expect(vatCountryCode('PL1111111111')).toBe('PL');
    expect(vatCountryCode('pl1111111111')).toBe('PL');
    expect(vatCountryCode('DE123')).toBe('DE');
    expect(vatCountryCode('1111111111')).toBeNull();
    expect(vatCountryCode('1A')).toBe('1A');
    expect(vatCountryCode('')).toBeNull();
    expect(vatCountryCode(null)).toBeNull();
  });
});

describe('vatNumber (l10n_pl_edi account_move.py:148-149, split_vat)', () => {
  test('the PL NIP compact', () => {
    expect(vatNumber('PL9999999999')).toBe('9999999999');
    expect(vatNumber('PL 111-111-11-11')).toBe('1111111111');
    // stdnum.pl.nip.compact removes only spaces and hyphens, so dots stay.
    expect(vatNumber('PL111.111.11.11')).toBe('111.111.11.11');
  });

  test('a domestic number keeps its digits', () => {
    expect(vatNumber('1111111111')).toBe('1111111111');
  });

  test('the generic fallback for other countries', () => {
    // stdnum's DE compact is a gap; split_vat falls back to clean + prefix strip.
    expect(vatNumber('DE 123.456')).toBe('123456');
  });

  test('empty and not-available identifiers', () => {
    expect(vatNumber('/')).toBe('');
    expect(vatNumber('na')).toBe('');
    expect(vatNumber('NA')).toBe('');
    expect(vatNumber('')).toBe('');
    expect(vatNumber(null)).toBe('');
  });
});
