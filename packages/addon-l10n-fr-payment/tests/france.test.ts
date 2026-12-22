import { describe, expect, test } from 'bun:test';

import { FRANCE_COUNTRY_CODES, isFranceCountry } from '@odoo/addon-l10n-fr-payment';

// Source: odoo-old/addons/l10n_fr/models/res_company.py:17-26 (Odoo 20 @
// 67611077d3ee).

describe('France country helper', () => {
  test('_get_france_country_codes lists France and DOM-TOM in Odoo order', () => {
    expect(FRANCE_COUNTRY_CODES).toEqual([
      'FR',
      'MF',
      'MQ',
      'NC',
      'PF',
      'RE',
      'GF',
      'GP',
      'TF',
      'BL',
      'PM',
      'YT',
      'WF',
    ]);
  });

  test('every listed code is France', () => {
    for (const code of FRANCE_COUNTRY_CODES) {
      expect(isFranceCountry(code)).toBe(true);
    }
  });

  test('France and the DOM-TOM codes are France', () => {
    expect(isFranceCountry('FR')).toBe(true);
    expect(isFranceCountry('GP')).toBe(true);
    expect(isFranceCountry('YT')).toBe(true);
    expect(isFranceCountry('NC')).toBe(true);
  });

  test('another country is not France', () => {
    expect(isFranceCountry('BE')).toBe(false);
    expect(isFranceCountry('DE')).toBe(false);
    expect(isFranceCountry('CA')).toBe(false);
  });

  test('an unset country is not France', () => {
    expect(isFranceCountry(null)).toBe(false);
    expect(isFranceCountry(undefined)).toBe(false);
    expect(isFranceCountry('')).toBe(false);
  });

  test('the comparison is exact like Odoo country codes', () => {
    expect(isFranceCountry('fr')).toBe(false);
  });
});
