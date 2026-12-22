import { describe, expect, test } from 'bun:test';

import {
  FRANCE_COUNTRY_CODES,
  isAccountingUnalterable,
  isFranceCountryCode,
} from '@odoo/addon-l10n-re';

describe('France/DOM-TOM country helpers (l10n_fr/models/res_company.py:17-31)', () => {
  test('pins the France and DOM-TOM codes including Réunion', () => {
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
    expect(FRANCE_COUNTRY_CODES).toContain('RE');
  });

  test('membership is exact and case-sensitive', () => {
    expect(isFranceCountryCode('RE')).toBe(true);
    expect(isFranceCountryCode('FR')).toBe(true);
    expect(isFranceCountryCode('re')).toBe(false);
    expect(isFranceCountryCode('US')).toBe(false);
    expect(isFranceCountryCode(null)).toBe(false);
    expect(isFranceCountryCode(undefined)).toBe(false);
  });

  test('accounting is unalterable for French companies with a VAT or country', () => {
    expect(isAccountingUnalterable({ countryCode: null, hasVat: false })).toBe(false);
    expect(isAccountingUnalterable({ countryCode: null, hasVat: true })).toBe(false);
    expect(isAccountingUnalterable({ countryCode: 'RE', hasVat: false })).toBe(true);
    expect(isAccountingUnalterable({ countryCode: 'RE', hasVat: true })).toBe(true);
    expect(isAccountingUnalterable({ countryCode: 'FR', hasVat: true })).toBe(true);
    expect(isAccountingUnalterable({ countryCode: 'US', hasVat: true })).toBe(false);
    expect(isAccountingUnalterable({ countryCode: 're', hasVat: true })).toBe(false);
  });
});
