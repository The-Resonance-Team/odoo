import { describe, expect, test } from 'bun:test';

import { allowedCompanyCountryCodes, companyTaxOfficeId } from '../index';

describe('l10n_tr company helpers', () => {
  test('session allowed companies get their fiscal country code', () => {
    expect(
      allowedCompanyCountryCodes([
        { id: 1n, fiscalCountryCode: 'TR' },
        { id: 2, fiscalCountryCode: null },
      ]),
    ).toEqual({ '1': 'TR', '2': null });
  });

  test('the company tax office is the related partner value', () => {
    expect(companyTaxOfficeId(5n)).toBe(5n);
    expect(companyTaxOfficeId(undefined)).toBeNull();
  });
});
