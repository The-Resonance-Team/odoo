import { describe, expect, test } from 'bun:test';

import {
  EU_VAT_WITHOUT_MONACO_COUNTRY_GROUP,
  FRANCE_COUNTRY_CODES,
  FR_AND_MC_AND_DROM_COUNTRY_GROUP,
  FR_AND_MC_COUNTRY_GROUP,
  isFranceCountryCode,
  isFrenchCompanyCountry,
  isFrenchPartnerCountry,
} from '@odoo/addon-l10n-fr';

describe('France country codes', () => {
  test('the exact Odoo list and order', () => {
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

  test('membership includes DOM-TOM but not Monaco or other neighbours', () => {
    for (const code of FRANCE_COUNTRY_CODES) expect(isFranceCountryCode(code)).toBe(true);
    expect(isFranceCountryCode('MC')).toBe(false);
    expect(isFranceCountryCode('BE')).toBe(false);
    expect(isFranceCountryCode('')).toBe(false);
    expect(isFranceCountryCode(null)).toBe(false);
    expect(isFranceCountryCode(undefined)).toBe(false);
  });

  test('company and partner computes share the list', () => {
    expect(isFrenchCompanyCountry('FR')).toBe(true);
    expect(isFrenchPartnerCountry('YT')).toBe(true);
    expect(isFrenchCompanyCountry('MC')).toBe(false);
    expect(isFrenchPartnerCountry('MC')).toBe(false);
  });
});

describe('country groups', () => {
  test('l10n_fr groups', () => {
    expect(FR_AND_MC_COUNTRY_GROUP).toMatchObject({
      xmlid: 'fr_and_mc',
      name: 'France and Monaco',
      code: 'FR-MC',
      countryXmlids: ['base.fr', 'base.mc'],
    });
    expect(FR_AND_MC_AND_DROM_COUNTRY_GROUP.countryXmlids).toEqual([
      'base.fr',
      'base.mc',
      'base.gf',
      'base.gp',
      'base.mq',
      'base.re',
      'base.yt',
    ]);
    expect(FR_AND_MC_AND_DROM_COUNTRY_GROUP.code).toBe('FR-MC-DROM');
  });

  test('l10n_fr_account EU VAT group without Monaco', () => {
    const group = EU_VAT_WITHOUT_MONACO_COUNTRY_GROUP;
    expect(group.code).toBe('EU-VAT-no-mc');
    expect(group.countryXmlids).toHaveLength(27);
    expect(group.countryXmlids).toContain('base.fr');
    expect(group.countryXmlids).not.toContain('base.mc');
    expect(group.excludedStateXmlids).toEqual([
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
