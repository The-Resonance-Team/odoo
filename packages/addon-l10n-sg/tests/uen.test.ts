import { describe, expect, test } from 'bun:test';

import {
  SgError,
  calcSgLocalCompanyCheckDigit,
  calcSgOtherCheckDigit,
  companyUen,
  deduceCountryCodeWithUen,
  documentLayoutUen,
  isSgUenValid,
  partnerUen,
  setPartnerUen,
  validateSgUen,
  validateSgUenIdentifier,
} from '@odoo/addon-l10n-sg';

const codeOf = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    return (error as SgError).code;
  }
  return 'no error';
};

describe('validateSgUen (stdnum sg/uen.py)', () => {
  test('accepts the four documented examples', () => {
    for (const value of ['00192200M', '197401143C', 'S16FC0121D', 'T01FC6132D']) {
      expect(validateSgUen(value)).toBe(value);
    }
  });

  test('compacts case and surrounding whitespace', () => {
    expect(validateSgUen('  00192200m ')).toBe('00192200M');
  });

  test('rejects a wrong length, format, checksum and component', () => {
    expect(codeOf(() => validateSgUen('123456'))).toBe('invalid_length');
    expect(codeOf(() => validateSgUen('0019220AM'))).toBe('invalid_format');
    expect(codeOf(() => validateSgUen('00192200X'))).toBe('invalid_checksum');
    expect(codeOf(() => validateSgUen('A01FC0121D'))).toBe('invalid_component');
  });

  test('the ROC and T-prefix year checks follow currentYear', () => {
    const futureRoc = '209901234' + calcSgLocalCompanyCheckDigit('209901234');
    expect(codeOf(() => validateSgUen(futureRoc, { currentYear: 2024 }))).toBe('invalid_component');
    expect(validateSgUen(futureRoc, { currentYear: 2100 })).toBe(futureRoc);

    const futureT = 'T25FC0121' + calcSgOtherCheckDigit('T25FC0121');
    expect(codeOf(() => validateSgUen(futureT, { currentYear: 2024 }))).toBe('invalid_component');
    expect(validateSgUen(futureT, { currentYear: 2026 })).toBe(futureT);
  });

  test('isSgUenValid is the boolean form', () => {
    expect(isSgUenValid('00192200M')).toBe(true);
    expect(isSgUenValid('00192200X')).toBe(false);
    expect(isSgUenValid('123456')).toBe(false);
  });
});

describe('validateSgUenIdentifier (Odoo sg_uen_validate, scheme 0195 prefixes)', () => {
  test('a plain UEN validates as-is', () => {
    expect(validateSgUenIdentifier('00192200M')).toBe('00192200M');
  });

  test('a UEN wrapped in SGUEN/SGUXN validates the remainder and keeps the prefix', () => {
    expect(validateSgUenIdentifier('sguxn00192200m')).toBe('SGUXN00192200M');
    expect(validateSgUenIdentifier('SGUEN00192200M')).toBe('SGUEN00192200M');
  });

  test('test and universal prefixes are taken as they are', () => {
    expect(validateSgUenIdentifier('FRUIDsomeidentifier')).toBe('FRUIDsomeidentifier');
    expect(validateSgUenIdentifier('SGTSTwhatever')).toBe('SGTSTwhatever');
    expect(validateSgUenIdentifier('SGGSTwhatever')).toBe('SGGSTwhatever');
  });

  test('a UEN prefix wrapping an invalid UEN still raises', () => {
    expect(() => validateSgUenIdentifier('SGUENnotauen')).toThrow(SgError);
  });
});

describe('partner UEN helpers (l10n_sg res_partner.py)', () => {
  test('partnerUen reads SG_UEN from the identifiers JSON', () => {
    expect(partnerUen({ SG_UEN: '00192200M' })).toBe('00192200M');
    expect(partnerUen({ SG_UEN: '00192200M', BE_EN: '0477472701' })).toBe('00192200M');
    expect(partnerUen({})).toBeUndefined();
    expect(partnerUen(null)).toBeUndefined();
  });

  test('setPartnerUen validates, normalizes and removes empty values', () => {
    expect(setPartnerUen({}, '00192200M')).toEqual({ SG_UEN: '00192200M' });
    expect(setPartnerUen({ SG_UEN: 'old', BE_EN: '0477472701' }, '')).toEqual({
      BE_EN: '0477472701',
    });
    expect(setPartnerUen({ SG_UEN: 'old' }, '/')).toEqual({});
    expect(setPartnerUen({}, 'sguxn00192200m')).toEqual({ SG_UEN: 'SGUXN00192200M' });
  });

  test('setPartnerUen raises the Odoo message on an invalid identifier', () => {
    try {
      setPartnerUen({}, 'SGUENnotauen');
      throw new Error('expected setPartnerUen to throw');
    } catch (error) {
      const sgError = error as SgError;
      expect(sgError).toBeInstanceOf(SgError);
      expect(sgError.code).toBe('invalid_identifier');
      expect(sgError.message).toContain('Invalid identifier: SGUENnotauen');
    }
  });

  test('deduceCountryCodeWithUen and the company/layout related values', () => {
    expect(deduceCountryCodeWithUen('00192200M', null)).toBe('SG');
    expect(deduceCountryCodeWithUen(undefined, 'MY')).toBe('MY');
    expect(deduceCountryCodeWithUen(undefined, null)).toBeNull();
    expect(companyUen('00192200M')).toBe('00192200M');
    expect(companyUen(undefined)).toBeNull();
    expect(documentLayoutUen('00192200M')).toBe('00192200M');
    expect(documentLayoutUen(null)).toBeNull();
  });
});
