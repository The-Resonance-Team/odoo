import { describe, expect, test } from 'bun:test';

import {
  compactNip,
  splitVat,
  validateNip,
  vatCountryCode,
  vatNumber,
} from '@odoo/addon-l10n-pl-edi';

// Vectors from the Odoo 20 pl source and the NIPs used by its tests
// (l10n_pl_edi/tests/test_l10n_pl_edi.py:46-52, 229-235) plus hand checks of
// the stdnum.pl.nip checksum.
describe('NIP validation (stdnum.pl.nip)', () => {
  test('the test company and partner NIPs are valid', () => {
    expect(validateNip('PL1234567883')).toBe(true);
    expect(validateNip('1234567883')).toBe(true);
    expect(validateNip('1111111111')).toBe(true);
    expect(validateNip('7492091229')).toBe(true);
  });

  test('compact strips separators and the PL prefix', () => {
    expect(compactNip(' PL-123 456-78-83 ')).toBe('1234567883');
    expect(compactNip('1234567883')).toBe('1234567883');
  });

  test('a wrong check digit, a checksum of 10, wrong lengths and non-digits are invalid', () => {
    expect(validateNip('1234567882')).toBe(false);
    // weights sum to 10 modulo 11, which never equals a digit
    expect(validateNip('0000000030')).toBe(false);
    expect(validateNip('123')).toBe(false);
    expect(validateNip('12345678831')).toBe(false);
    expect(validateNip('abcdefghij')).toBe(false);
  });
});

describe('splitVat (odoo/tools/business_data.py:34-73)', () => {
  test('PL goes through the NIP compact', () => {
    expect(splitVat('PL1234567883')).toEqual({ countryCode: 'PL', number: '1234567883' });
    expect(splitVat('pl 123 456 78 83')).toEqual({ countryCode: 'PL', number: '1234567883' });
  });

  test('a default country code wins over the VAT prefix', () => {
    expect(splitVat('1234567883', 'PL')).toEqual({ countryCode: 'PL', number: '1234567883' });
  });

  test('other countries use the generic fallback', () => {
    expect(splitVat('DE286808614')).toEqual({ countryCode: 'DE', number: '286808614' });
    expect(splitVat('GB298357641')).toEqual({ countryCode: 'GB', number: '298357641' });
    // Odoo's fallback clean removes spaces, dots and hyphens, but not '/'
    expect(splitVat('12.345.678/9')).toEqual({ countryCode: '', number: '12345678/9' });
  });

  test('empty and placeholder VAT values have an empty number', () => {
    expect(splitVat(null)).toEqual({ countryCode: '', number: '' });
    expect(splitVat('/')).toEqual({ countryCode: '', number: '' });
    // the alphabetic prefix is kept as the (uppercased) country code
    expect(splitVat('na')).toEqual({ countryCode: 'NA', number: '' });
  });
});

describe('VAT country and number (account_move.py:143-151)', () => {
  test('the country comes from the alphabetic prefix only', () => {
    expect(vatCountryCode('PL1234567883')).toBe('PL');
    expect(vatCountryCode('de286808614')).toBe('DE');
    expect(vatCountryCode('1234567883')).toBeNull();
    expect(vatCountryCode('')).toBeNull();
    expect(vatCountryCode(null)).toBeNull();
  });

  test('the number is split_vat[1]', () => {
    expect(vatNumber('GB298357641')).toBe('298357641');
    expect(vatNumber('PL1234567883')).toBe('1234567883');
    expect(vatNumber(null)).toBe('');
  });
});
