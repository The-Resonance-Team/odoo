import { describe, expect, test } from 'bun:test';

import {
  checkHuVat,
  compactHuVat,
  convertHuLocalToEuVat,
  formatHuVat,
  huVatChecksum,
  huVatKind,
  isValidHuAnum,
  l10nHuEuVat,
  splitHuVat,
} from '@odoo/addon-l10n-hu';

describe('HU VAT helpers (base res_partner.py, stdnum hu/anum.py)', () => {
  test('compact strips spaces, dashes, case and the HU prefix', () => {
    expect(compactHuVat('hu 1289-2312')).toBe('12892312');
    expect(compactHuVat('HU12345676')).toBe('12345676');
    expect(compactHuVat('8071592153')).toBe('8071592153');
  });

  test('split keeps the HU country and empties / and na', () => {
    expect(splitHuVat('HU-1289-2312')).toEqual({ countryCode: 'HU', number: '12892312' });
    expect(splitHuVat('/')).toEqual({ countryCode: 'HU', number: '' });
    expect(splitHuVat('na')).toEqual({ countryCode: 'HU', number: '' });
  });

  test('ANUM checksum: weights 9,7,3,1,9,7,3,1 modulo 10', () => {
    expect(huVatChecksum('12892312')).toBe(0);
    expect(huVatChecksum('12892313')).toBe(1);
    expect(huVatChecksum('12345676')).toBe(0);
  });

  test('isValidHuAnum requires 8 digits and checksum 0', () => {
    expect(isValidHuAnum('HU12892312')).toBe(true);
    expect(isValidHuAnum('12892313')).toBe(false);
    expect(isValidHuAnum('1234567')).toBe(false);
    expect(isValidHuAnum('1234567A')).toBe(false);
  });

  test('kind follows the Odoo pattern order', () => {
    expect(huVatKind('12345678-1-11')).toBe('company');
    expect(huVatKind('8071592153')).toBe('individual');
    expect(huVatKind('12345678')).toBe('european');
    expect(huVatKind('HU12345676')).toBeNull();
  });

  test('check_vat_hu accepts the patterns, otherwise the ANUM checksum decides', () => {
    expect(checkHuVat('12345678-1-11')).toBe(true);
    expect(checkHuVat('8071592153')).toBe(true);
    // Any bare 8-digit value passes the European pattern, even a bad checksum.
    expect(checkHuVat('12345678')).toBe(true);
    expect(checkHuVat('12892313')).toBe(true);
    expect(checkHuVat('HU12892312')).toBe(true);
    expect(checkHuVat('HU12892313')).toBe(false);
    expect(checkHuVat('12345678-6-11')).toBe(false);
    expect(checkHuVat('')).toBe(false);
  });

  test('format_vat_hu puts the dashes back for company TINs', () => {
    expect(formatHuVat('12345678111')).toBe('12345678-1-11');
    expect(formatHuVat('HU 12345678-1-11')).toBe('12345678-1-11');
    expect(formatHuVat('HU12345676')).toBe('12345676');
    expect(formatHuVat('8071592153')).toBe('8071592153');
  });

  test('_convert_hu_local_to_eu_vat covers company TINs and bare 8 digits only', () => {
    expect(convertHuLocalToEuVat('12345678-1-11')).toBe('HU12345678');
    expect(convertHuLocalToEuVat('12345678')).toBe('HU12345678');
    expect(convertHuLocalToEuVat('8071592153')).toBeNull();
    expect(convertHuLocalToEuVat('HU12345676')).toBeNull();
  });

  test('the l10n_hu_eu_vat compute skips empty and /', () => {
    expect(l10nHuEuVat('12345678-1-11')).toBe('HU12345678');
    expect(l10nHuEuVat('')).toBeNull();
    expect(l10nHuEuVat(null)).toBeNull();
    expect(l10nHuEuVat('/')).toBeNull();
    expect(l10nHuEuVat('8071592153')).toBeNull();
  });
});
