import { describe, expect, test } from 'bun:test';
import {
  calcCodiceFiscaleCheckDigit,
  compactItVat,
  getCodiceFiscaleBirthDate,
  hasVat,
  isPersonalCodiceFiscale,
  isValidCodiceFiscale,
  isValidItVat,
  splitVat,
  validateItVat,
} from '@odoo/addon-l10n-it-edi';

// Odoo 20 tests/test_res_partner.py:17-68 (test_validate_fiscal_code).
const VALID_CODES = [
  'AORTHV05P30V295L',
  'SPDTHB43S93F42VH',
  'MDRTUV99H14X2MNU',
  'XPTDRX73R64YPLUD',
  'LOLXDR40T3MZRTSV',
  'GJTIUG55DLQZRTSS',
  'CDEOTG5PBLQZRTSE',
  'PERTLELPALQZRTSN',
  'IT12345678887',
  'IT12345670546',
  'IT95286931217',
  'IT95867361206',
  'IT94567689990',
  '12345670546',
  '95286931217',
  '95867361206',
  '94567689990',
];
const INVALID_CODES = [
  'AORTHV05P34V295U',
  'SPDTHB43O93F42VH',
  'MDRTUVV9H14X2MNU',
  'XPTDRX73RS4YPLUD',
  'LOLXDRQ0T3QZRTSJ',
  'GJTIUGR5DLQZRTSS',
  'CDEOTG5PBLQZRTSS',
  'PERTLEZPALQZRTSN',
  'IT12345678901',
  'IT12345678885',
  'IT45689349992',
  'IT78239131204',
  'IT45692151219',
  '12345678901',
  '12345678885',
  '45689349992',
  '78239131204',
  '45692151219',
];

describe('Italian tax ids', () => {
  test.each(VALID_CODES)('%s is a valid codice fiscale or VAT', (code: string) => {
    expect(isValidCodiceFiscale(code) || isValidItVat(code)).toBe(true);
  });

  test.each(INVALID_CODES)('%s is not a valid codice fiscale nor VAT', (code: string) => {
    expect(isValidCodiceFiscale(code) || isValidItVat(code)).toBe(false);
  });

  test('VAT compaction and check digit', () => {
    expect(compactItVat('IT 00743110157')).toBe('00743110157');
    expect(validateItVat('IT 00743110157')).toBe('00743110157');
    expect(() => validateItVat('00743110158')).toThrow('Invalid VAT number checksum');
    expect(() => validateItVat('00000000000')).toThrow('Invalid VAT number format');
    expect(() => validateItVat('0074311015')).toThrow('Invalid VAT number length');
    // Province 101 is not a real province code.
    expect(() => validateItVat('00743111015')).toThrow('Invalid VAT province code');
  });

  test('personal code shape and check letter', () => {
    expect(isPersonalCodiceFiscale('RCCMNL83S18D969H')).toBe(true);
    expect(isPersonalCodiceFiscale('00743110157')).toBe(false);
    expect(calcCodiceFiscaleCheckDigit('RCCMNL83S18D969')).toBe('H');
    expect(getCodiceFiscaleBirthDate('RCCMNL83S18D969H').toISOString().slice(0, 10)).toBe(
      '1983-11-18',
    );
    // Female day numbers are offset by 40: CNTCHR83T41D969D is day 1.
    expect(getCodiceFiscaleBirthDate('CNTCHR83T41D969D').toISOString().slice(0, 10)).toBe(
      '1983-12-01',
    );
  });

  test('hasVat ignores the placeholders', () => {
    expect(hasVat('IT12345678887')).toBe(true);
    expect(hasVat(false)).toBe(false);
    expect(hasVat('')).toBe(false);
    expect(hasVat('/')).toBe(false);
    expect(hasVat('na')).toBe(false);
    expect(hasVat('NA')).toBe(false);
  });

  test('splitVat keeps non-EU VAT as-is and strips EU prefixes', () => {
    // tests/test_res_partner.py:115-183 (test_normalized_country_and_vat cases).
    expect(splitVat('FR 13542107651', 'FR')).toEqual(['FR', '13542107651']);
    expect(splitVat('ESA95758389', 'ES')).toEqual(['ES', 'A95758389']);
    expect(splitVat('A95758389', 'ES')).toEqual(['ES', 'A95758389']);
    expect(splitVat('IT06289781004', 'IT')).toEqual(['IT', '06289781004']);
    expect(splitVat('911-92-3333', 'US')).toEqual(['US', '911923333']);
    expect(splitVat('/')).toEqual(['', '']);
  });
});
