import { describe, expect, test } from 'bun:test';

import { GCC_COUNTRY_GROUP_CODE, isGccCountry } from '@odoo/addon-l10n-gcc-invoice';

describe('isGccCountry (l10n_gcc_invoice res_company.py:10-13)', () => {
  test('the group code is the base data code', () => {
    expect(GCC_COUNTRY_GROUP_CODE).toBe('GCC');
  });

  test('is true for a GCC member country', () => {
    expect(isGccCountry({ countryGroupCodes: ['GCC'] })).toBe(true);
  });

  test('is true when GCC is one of several groups', () => {
    expect(isGccCountry({ countryGroupCodes: ['EU', 'GCC'] })).toBe(true);
  });

  test('is false for a country outside the GCC group', () => {
    expect(isGccCountry({ countryGroupCodes: ['EU'] })).toBe(false);
  });

  test('is false for a country with no group (Odoo stores [""])', () => {
    expect(isGccCountry({ countryGroupCodes: [''] })).toBe(false);
  });

  test('is false without a country', () => {
    expect(isGccCountry(null)).toBe(false);
    expect(isGccCountry(undefined)).toBe(false);
  });
});
