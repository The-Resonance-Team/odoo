import { describe, expect, test } from 'bun:test';

import { GCC_COUNTRY_CODES, bhFiscalPositionForCountry, isGccCountry } from '@odoo/addon-l10n-bh';

describe('automatic Bahrain fiscal position matching', () => {
  test('the GCC group is the six countries of base data', () => {
    expect(GCC_COUNTRY_CODES).toEqual(['SA', 'AE', 'BH', 'OM', 'QA', 'KW']);
    for (const code of GCC_COUNTRY_CODES) expect(isGccCountry(code)).toBe(true);
    expect(isGccCountry('FR')).toBe(false);
    expect(isGccCountry(null)).toBe(false);
    expect(isGccCountry(undefined)).toBe(false);
  });

  test('a Bahrain partner gets the domestic position', () => {
    expect(bhFiscalPositionForCountry('BH')).toBe('fiscal_position_template_dom');
  });

  test('another GCC partner gets the GCC position', () => {
    for (const code of ['SA', 'AE', 'OM', 'QA', 'KW']) {
      expect(bhFiscalPositionForCountry(code)).toBe('fiscal_position_non_bahrain_gcc');
    }
  });

  test('a non-GCC partner gets the catch-all position', () => {
    expect(bhFiscalPositionForCountry('FR')).toBe('fiscal_position_non_bahrain');
    expect(bhFiscalPositionForCountry('US')).toBe('fiscal_position_non_bahrain');
  });

  test('a partner without a country gets no position', () => {
    // partner.py:286-287 returns before the catch-all position is tried.
    expect(bhFiscalPositionForCountry(null)).toBeNull();
    expect(bhFiscalPositionForCountry(undefined)).toBeNull();
    expect(bhFiscalPositionForCountry('')).toBeNull();
  });

  test('the comparison is exact like a record comparison', () => {
    expect(bhFiscalPositionForCountry('bh')).toBe('fiscal_position_non_bahrain');
    expect(bhFiscalPositionForCountry('bh', ['bh'])).toBe('fiscal_position_non_bahrain_gcc');
  });

  test('a caller-provided group changes only the group match', () => {
    expect(bhFiscalPositionForCountry('EG', ['EG'])).toBe('fiscal_position_non_bahrain_gcc');
    expect(bhFiscalPositionForCountry('EG')).toBe('fiscal_position_non_bahrain');
  });
});
