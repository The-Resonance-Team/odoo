import { describe, expect, test } from 'bun:test';

import {
  DOM_TOM_COUNTRY_GROUP_CODE,
  EU_VAT_WITHOUT_MONACO,
  FRANCE_COUNTRY_CODES,
  FR_AND_MC_AND_DROM_COUNTRY_XMLIDS,
  isAccountingUnalterable,
  isDomTomCountry,
  isFranceCountryCode,
  isFrenchCountry,
} from '@odoo/addon-l10n-fr-account';

describe('France country helpers', () => {
  test('the country list is res.company._get_france_country_codes verbatim', () => {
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

  test('every listed code is France, others are not', () => {
    for (const code of FRANCE_COUNTRY_CODES) {
      expect(isFranceCountryCode(code)).toBe(true);
      expect(isFrenchCountry(code)).toBe(true);
    }
    for (const code of ['DE', 'MC', 'BE', '', 'fr']) expect(isFranceCountryCode(code)).toBe(false);
    expect(isFranceCountryCode(null)).toBe(false);
    expect(isFranceCountryCode(undefined)).toBe(false);
  });

  test('accounting is unalterable only for a French company with VAT or country', () => {
    expect(isAccountingUnalterable({ hasVat: false, countryCode: null })).toBe(false);
    expect(isAccountingUnalterable({ hasVat: true, countryCode: 'FR' })).toBe(true);
    expect(isAccountingUnalterable({ hasVat: false, countryCode: 'GP' })).toBe(true);
    expect(isAccountingUnalterable({ hasVat: false, countryCode: 'MC' })).toBe(false);
  });

  test('DOM-TOM membership is the country group code', () => {
    expect(DOM_TOM_COUNTRY_GROUP_CODE).toBe('DOM-TOM');
    expect(isDomTomCountry(['DOM-TOM'])).toBe(true);
    expect(isDomTomCountry(['EU-VAT-no-mc', 'DOM-TOM'])).toBe(true);
    expect(isDomTomCountry(['EU-VAT-no-mc'])).toBe(false);
    expect(isDomTomCountry([])).toBe(false);
    expect(isDomTomCountry(null)).toBe(false);
  });

  test('the country groups carry their XML members', () => {
    expect(FR_AND_MC_AND_DROM_COUNTRY_XMLIDS).toEqual([
      'base.fr',
      'base.mc',
      'base.gf',
      'base.gp',
      'base.mq',
      'base.re',
      'base.yt',
    ]);
    expect(EU_VAT_WITHOUT_MONACO.code).toBe('EU-VAT-no-mc');
    expect(EU_VAT_WITHOUT_MONACO.name).toBe('European Union VAT (Without Monaco)');
    expect(EU_VAT_WITHOUT_MONACO.countryXmlids).toHaveLength(27);
    expect(EU_VAT_WITHOUT_MONACO.countryXmlids).toContain('base.fr');
    expect(EU_VAT_WITHOUT_MONACO.countryXmlids).not.toContain('base.mc');
    expect(EU_VAT_WITHOUT_MONACO.excludedStateXmlids).toEqual([
      'base.state_es_ce',
      'base.state_es_ml',
      'base.state_es_tf',
      'base.state_es_gc',
      'base.state_nl_bq1',
      'base.state_nl_bq2',
      'base.state_nl_bq3',
    ]);
  });
});
