import { describe, expect, test } from 'bun:test';

import {
  EU_COUNTRY_CODES,
  countryFromVat,
  isEuropeanCountry,
  ossCompany,
  ossDestinationCountries,
} from '../index';

// Odoo sources: base/data/res_country_data.xml:1714-1723,
// res_company.py:20-21, :34, :43-46 and :229-240, res_config_settings.py:13-16.
const COUNTRY_CODES = new Set([...EU_COUNTRY_CODES, 'GB', 'CH', 'US']);

describe('EU_COUNTRY_CODES', () => {
  test('is the base.europe group: 27 EU members', () => {
    expect(EU_COUNTRY_CODES.size).toBe(27);
    expect(EU_COUNTRY_CODES.has('DE')).toBe(true);
    expect(EU_COUNTRY_CODES.has('IE')).toBe(true);
    expect(EU_COUNTRY_CODES.has('HR')).toBe(true);
  });

  test('excludes European countries outside the EU', () => {
    expect(EU_COUNTRY_CODES.has('GB')).toBe(false);
    expect(EU_COUNTRY_CODES.has('CH')).toBe(false);
    expect(EU_COUNTRY_CODES.has('NO')).toBe(false);
  });
});

describe('isEuropeanCountry', () => {
  test('accepts EU codes only', () => {
    expect(isEuropeanCountry('BE')).toBe(true);
    expect(isEuropeanCountry('GB')).toBe(false);
    expect(isEuropeanCountry('US')).toBe(false);
    expect(isEuropeanCountry(null)).toBe(false);
    expect(isEuropeanCountry(undefined)).toBe(false);
  });
});

describe('countryFromVat', () => {
  test('uses a VAT prefix that is a country code', () => {
    expect(countryFromVat('BE0477472701', 'US', COUNTRY_CODES)).toBe('BE');
    expect(countryFromVat('GB123', 'US', COUNTRY_CODES)).toBe('GB');
  });

  test('falls back to the fiscal country when the prefix does not resolve', () => {
    expect(countryFromVat('be0477472701', 'US', COUNTRY_CODES)).toBe('US'); // codes are uppercase
    expect(countryFromVat('ZZ123', 'US', COUNTRY_CODES)).toBe('US');
    expect(countryFromVat('B123', 'US', COUNTRY_CODES)).toBe('US');
    expect(countryFromVat('123', 'US', COUNTRY_CODES)).toBe('US');
    expect(countryFromVat('', 'US', COUNTRY_CODES)).toBe('US');
    expect(countryFromVat(null, 'US', COUNTRY_CODES)).toBe('US');
    expect(countryFromVat(undefined, 'US', COUNTRY_CODES)).toBe('US');
  });
});

describe('ossDestinationCountries', () => {
  const eu = ['AT', 'BE', 'DE', 'FR'];

  test('removes the fiscal country and foreign-VAT position countries', () => {
    expect(ossDestinationCountries(eu, 'BE')).toEqual(['AT', 'DE', 'FR']);
    expect(ossDestinationCountries(eu, 'BE', ['DE'])).toEqual(['AT', 'FR']);
  });

  test('keeps the EU order', () => {
    expect(ossDestinationCountries(['FR', 'AT', 'DE'], 'BE', ['AT'])).toEqual(['FR', 'DE']);
  });
});

describe('ossCompany', () => {
  test('picks the deepest branch with a tax id', () => {
    expect(
      ossCompany(
        [
          { id: 1, vat: null },
          { id: 2, vat: 'BE01' },
          { id: 3, vat: null },
        ],
        1,
      ),
    ).toBe(2);
    expect(
      ossCompany(
        [
          { id: 1, vat: 'BE01' },
          { id: 2, vat: 'BE02' },
        ],
        1,
      ),
    ).toBe(2);
  });

  test('defaults to the root company without any tax id', () => {
    expect(
      ossCompany(
        [
          { id: 1, vat: null },
          { id: 2, vat: '' },
        ],
        1,
      ),
    ).toBe(1);
    expect(ossCompany([], 9)).toBe(9);
  });
});
