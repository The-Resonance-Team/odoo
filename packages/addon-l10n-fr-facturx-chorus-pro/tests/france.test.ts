import { describe, expect, test } from 'bun:test';

import { FRANCE_COUNTRY_CODES, getFranceCountryCodes, isFranceCountryCode } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_fr/models/res_company.py:22-26.

describe('France country codes (l10n_fr res_company.py:22-26)', () => {
  test("the list is Odoo's France and DOM-TOM list, in source order", () => {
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

  test('metropolitan France and every DOM-TOM code are French', () => {
    for (const code of FRANCE_COUNTRY_CODES) {
      expect(isFranceCountryCode(code)).toBe(true);
    }
  });

  test('a DROM country is French (Odoo test_export_invoice_chorus_pro_overseas_drom uses MQ)', () => {
    expect(isFranceCountryCode('MQ')).toBe(true);
  });

  test('another country or a missing code is not French', () => {
    expect(isFranceCountryCode('BE')).toBe(false);
    expect(isFranceCountryCode('DE')).toBe(false);
    // Odoo's `in` list comparison is case-sensitive.
    expect(isFranceCountryCode('fr')).toBe(false);
    expect(isFranceCountryCode(null)).toBe(false);
    expect(isFranceCountryCode(undefined)).toBe(false);
  });

  test('each call returns a fresh mutable list, like Odoo', () => {
    const first = getFranceCountryCodes();
    const second = getFranceCountryCodes();
    expect(first).toEqual([...FRANCE_COUNTRY_CODES]);
    expect(first).not.toBe(second);
    first.push('XX');
    expect(getFranceCountryCodes()).toEqual([...FRANCE_COUNTRY_CODES]);
  });
});
