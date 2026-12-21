import { describe, expect, test } from 'bun:test';

import {
  CZ_COUNTRY_SETTINGS,
  CZ_ECONOMIC_ACTIVITY_CODES,
  czCompanyIdVisible,
  czExternalLayoutCompanyIdVisible,
  czRelationshipPersonAuthorized,
  czTradeRegistryVisible,
} from '@odoo/addon-l10n-cz';

// Values transcribed from odoo-old/addons/l10n_cz/models/res_company.py and
// data/res_country_data.xml (Odoo 20 @ 67611077d3ee).
describe('CZ company helpers', () => {
  test('the country settings are enforce_cities and the CZ address form', () => {
    expect(CZ_COUNTRY_SETTINGS).toEqual({
      code: 'CZ',
      enforceCities: true,
      addressViewXmlid: 'l10n_cz.cz_partner_address_form',
    });
  });

  test('the economic activity selection keeps all 50 source options in order', () => {
    expect(CZ_ECONOMIC_ACTIVITY_CODES).toHaveLength(50);
    expect(CZ_ECONOMIC_ACTIVITY_CODES[0]).toEqual({
      value: '10000',
      label: 'Plant and animal production, game management and related activities',
    });
    expect(CZ_ECONOMIC_ACTIVITY_CODES.at(-1)).toEqual({
      value: '32000',
      label: 'Aquaculture',
    });
    expect(CZ_ECONOMIC_ACTIVITY_CODES.find((code) => code.value === '14990')).toEqual({
      value: '14990',
      label: 'Raising of other animals, n.e.c.',
    });
    expect(new Set(CZ_ECONOMIC_ACTIVITY_CODES.map((code) => code.value)).size).toBe(50);
  });

  test('the authorized person relationship is their function or null', () => {
    expect(czRelationshipPersonAuthorized({ function: 'Director' })).toBe('Director');
    expect(czRelationshipPersonAuthorized({ function: null })).toBeNull();
    expect(czRelationshipPersonAuthorized(null)).toBeNull();
  });

  test('the invoice Company ID block needs an identifier and a CZ company', () => {
    expect(
      czCompanyIdVisible({ partnerIdentification: '12345678', companyCountryCode: 'CZ' }),
    ).toBe(true);
    expect(czCompanyIdVisible({ partnerIdentification: null, companyCountryCode: 'CZ' })).toBe(
      false,
    );
    expect(
      czCompanyIdVisible({ partnerIdentification: '12345678', companyCountryCode: 'SK' }),
    ).toBe(false);
  });

  test('the trade registry line needs a registry and a CZ company', () => {
    expect(czTradeRegistryVisible({ tradeRegistry: 'C 123', companyCountryCode: 'CZ' })).toBe(true);
    expect(czTradeRegistryVisible({ tradeRegistry: '', companyCountryCode: 'CZ' })).toBe(false);
    expect(czTradeRegistryVisible({ tradeRegistry: 'C 123', companyCountryCode: null })).toBe(
      false,
    );
  });

  test('the external layout identifier uses the fiscal country', () => {
    expect(
      czExternalLayoutCompanyIdVisible({
        partnerIdentification: '12345678',
        accountFiscalCountryCode: 'CZ',
      }),
    ).toBe(true);
    expect(
      czExternalLayoutCompanyIdVisible({
        partnerIdentification: '12345678',
        accountFiscalCountryCode: null,
      }),
    ).toBe(false);
  });
});
