import { describe, expect, test } from 'bun:test';

import { GT_CUI_RE, GtError, isValidGtCui, validateGtCui } from '@odoo/addon-l10n-gt';

const thrown = (run: () => unknown): GtError => {
  try {
    run();
  } catch (error) {
    return error as GtError;
  }
  throw new Error('expected the validator to throw');
};

describe('GT_CUI_RE (l10n_gt/tools/partner_identifiers.py:11)', () => {
  test('accepts 9 to 13 characters: 8 digits, a 0-9/K check digit, 0-4 admin digits', () => {
    expect(GT_CUI_RE.test('123456789')).toBe(true);
    expect(GT_CUI_RE.test('1234567890101')).toBe(true);
    expect(GT_CUI_RE.test('12345678K9999')).toBe(true);
    expect(GT_CUI_RE.test('12345678901234')).toBe(false);
    expect(GT_CUI_RE.test('1234567K90101')).toBe(false);
    expect(GT_CUI_RE.test('123456789 0101')).toBe(false);
  });
});

describe('validateGtCui (gt_cui_validate, partner_identifiers.py:14-22)', () => {
  test('returns the value unchanged when it is already normalized', () => {
    // 1*2+2*3+...+8*9 = 240; 240 % 11 = 9; check char '0123456789K'[9] = '9'.
    expect(validateGtCui('1234567890101')).toBe('1234567890101');
  });

  test('strips whitespace and hyphens before validating (:16)', () => {
    expect(validateGtCui(' 1234-5678 90101 ')).toBe('1234567890101');
    expect(validateGtCui('12345678\t90101')).toBe('1234567890101');
  });

  test('accepts the K check character when the weighted sum is 10 modulo 11', () => {
    // 5*2 = 10; 10 % 11 = 10; check char '0123456789K'[10] = 'K'.
    expect(validateGtCui('50000000K')).toBe('50000000K');
    expect(validateGtCui('50000000K0000')).toBe('50000000K0000');
  });

  test('the placeholder 1234567890101 of the metadata is a valid CUI', () => {
    expect(validateGtCui('1234567890101')).toBe('1234567890101');
  });

  test('raises the InvalidFormat equivalent for a bad shape (:17-18)', () => {
    for (const value of ['', '12345678', '123456789012345', 'A234567890101', '1234567K90101']) {
      const error = thrown(() => validateGtCui(value));
      expect(error).toBeInstanceOf(GtError);
      expect(error.code).toBe('invalid_format');
      expect(error.message).toBe(`invalid_format: ${value}`);
    }
  });

  test('raises the InvalidChecksum equivalent for a bad check digit (:19-21)', () => {
    // Same first 8 digits as a valid CUI, so only the check digit differs.
    for (const value of ['1234567800101', '500000001']) {
      const error = thrown(() => validateGtCui(value));
      expect(error).toBeInstanceOf(GtError);
      expect(error.code).toBe('invalid_checksum');
      expect(error.message).toBe(`invalid_checksum: ${value}`);
    }
  });

  test('isValidGtCui is the non-throwing form', () => {
    expect(isValidGtCui('1234567890101')).toBe(true);
    expect(isValidGtCui('50000000K')).toBe(true);
    expect(isValidGtCui('12345678')).toBe(false);
    expect(isValidGtCui('1234567800101')).toBe(false);
  });
});
