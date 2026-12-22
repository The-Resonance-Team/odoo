import { describe, expect, test } from 'bun:test';

import { partnerHasVat, pintAnzPartyLegalEntityNodes } from '@odoo/addon-l10n-anz-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py:65-89
// and odoo-old/odoo/addons/base/models/res_partner.py:942-945.

describe('PINT A-NZ party legal entity', () => {
  test('has_vat rejects the void markers (res_partner.py:942-945)', () => {
    expect(partnerHasVat('11225459588')).toBe(true);
    expect(partnerHasVat('/')).toBe(false);
    expect(partnerHasVat('na')).toBe(false);
    expect(partnerHasVat('NA')).toBe(false);
    expect(partnerHasVat('')).toBe(false);
    expect(partnerHasVat(null)).toBe(false);
  });

  test('an AU VAT becomes the ABN scheme 0151 (invoice.xml supplier)', () => {
    expect(
      pintAnzPartyLegalEntityNodes({
        countryCode: 'AU',
        name: 'company_1_data',
        vat: '11225459588',
      }),
    ).toEqual([
      {
        'cbc:RegistrationName': { _text: 'company_1_data' },
        'cbc:CompanyID': { _text: '11225459588', schemeID: '0151' },
      },
    ]);
  });

  test('an NZ VAT becomes the NZBN scheme 0088 (invoice.xml customer)', () => {
    expect(
      pintAnzPartyLegalEntityNodes({ countryCode: 'NZ', name: 'partner_a', vat: '49098576' }),
    ).toEqual([
      {
        'cbc:RegistrationName': { _text: 'partner_a' },
        'cbc:CompanyID': { _text: '49098576', schemeID: '0088' },
      },
    ]);
  });

  test('without a VAT the preferred routing identifier is used', () => {
    expect(
      pintAnzPartyLegalEntityNodes({
        countryCode: 'NZ',
        name: 'partner_a',
        vat: '/',
        routingIdentifier: { scheme: '0088', value: '9429047488083' },
      }),
    ).toEqual([
      {
        'cbc:RegistrationName': { _text: 'partner_a' },
        'cbc:CompanyID': { _text: '9429047488083', schemeID: '0088' },
      },
    ]);
  });

  test('other countries and empty identifiers leave the parent value untouched', () => {
    expect(
      pintAnzPartyLegalEntityNodes({ countryCode: 'FR', name: 'partner', vat: 'FR123' }),
    ).toBeUndefined();
    expect(
      pintAnzPartyLegalEntityNodes({ countryCode: 'AU', name: 'partner', vat: null }),
    ).toBeUndefined();
    expect(pintAnzPartyLegalEntityNodes({ countryCode: 'AU', name: 'partner' })).toBeUndefined();
  });
});
