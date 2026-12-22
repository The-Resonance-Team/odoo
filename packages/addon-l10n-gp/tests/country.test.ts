import { describe, expect, test } from 'bun:test';

import {
  DOM_TOM_COUNTRY_GROUP,
  FRANCE_COUNTRY_CODES,
  FR_MC_DROM_COUNTRY_GROUP,
  GP_COUNTRY,
  countryGroupCodes,
  isAccountingUnalterable,
  isDomTomCountry,
  isFranceCountry,
} from '@odoo/addon-l10n-gp';

describe('Guadeloupe country data', () => {
  test('base.gp is Guadeloupe in EUR with phone code 590', () => {
    // odoo/addons/base/data/res_country_data.xml:593-598
    expect(GP_COUNTRY).toEqual({
      code: 'GP',
      name: 'Guadeloupe',
      currencyCode: 'EUR',
      phoneCode: 590,
    });
  });

  test('DOM-TOM group members are transcribed from base data', () => {
    // odoo/addons/base/data/res_country_data.xml:1781-1788
    expect(DOM_TOM_COUNTRY_GROUP).toEqual({
      xmlid: 'base.dom-tom',
      code: 'DOM-TOM',
      name: 'DOM-TOM',
      countryCodes: ['YT', 'GP', 'MQ', 'GF', 'RE', 'PF', 'PM', 'MF', 'BL', 'NC'],
    });
    expect(DOM_TOM_COUNTRY_GROUP.countryCodes).toContain(GP_COUNTRY.code);
  });

  test('France-Monaco-DROM group members are transcribed from l10n_fr data', () => {
    // l10n_fr/data/res_country_data.xml:10-24
    expect(FR_MC_DROM_COUNTRY_GROUP).toEqual({
      xmlid: 'l10n_fr.fr_and_mc_and_drom',
      code: 'FR-MC-DROM',
      name: 'France and Monaco and Drom',
      countryCodes: ['FR', 'MC', 'GF', 'GP', 'MQ', 'RE', 'YT'],
    });
    expect(FR_MC_DROM_COUNTRY_GROUP.countryCodes).toContain(GP_COUNTRY.code);
  });

  test('_compute_country_group_codes falls back to [""]', () => {
    // odoo/addons/base/models/res_country.py:188-194
    expect(countryGroupCodes(['SEPA', null, 'DOM-TOM'])).toEqual(['SEPA', 'DOM-TOM']);
    expect(countryGroupCodes([])).toEqual(['']);
    expect(countryGroupCodes([null, ''])).toEqual(['']);
  });

  test('isDomTomCountry is a membership test on the fiscal country groups', () => {
    // account_fr_fec_export_wizard.py:90
    expect(isDomTomCountry(['DOM-TOM'])).toBe(true);
    expect(isDomTomCountry(['SEPA', 'DOM-TOM', 'FR-MC-DROM'])).toBe(true);
    expect(isDomTomCountry(['SEPA'])).toBe(false);
    expect(isDomTomCountry([])).toBe(false);
    expect(isDomTomCountry(null)).toBe(false);
  });
});

describe('French country helpers (l10n_fr/models/res_company.py)', () => {
  test('_get_france_country_codes has the 13 France-and-DOM-TOM codes', () => {
    // res_company.py:22-26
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

  test('_compute_is_france_country matches exact uppercase codes', () => {
    // res_company.py:17-20; res.country normalizes codes to uppercase
    expect(isFranceCountry('GP')).toBe(true);
    expect(isFranceCountry('FR')).toBe(true);
    expect(isFranceCountry('DE')).toBe(false);
    expect(isFranceCountry('gp')).toBe(false);
    expect(isFranceCountry(null)).toBe(false);
    expect(isFranceCountry(undefined)).toBe(false);
  });

  test('_is_accounting_unalterable', () => {
    // res_company.py:28-31
    expect(isAccountingUnalterable({ hasVat: false, countryCode: null })).toBe(false);
    expect(isAccountingUnalterable({ hasVat: false, countryCode: 'GP' })).toBe(true);
    expect(isAccountingUnalterable({ hasVat: true, countryCode: null })).toBe(false);
    expect(isAccountingUnalterable({ hasVat: true, countryCode: 'FR' })).toBe(true);
    expect(isAccountingUnalterable({ hasVat: true, countryCode: 'DE' })).toBe(false);
  });
});
