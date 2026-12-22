import { describe, expect, test } from 'bun:test';

import {
  getAeCountrySubentity,
  getAeCustomerPartyIdentificationNodes,
  getAeCustomerTaxSchemeNodes,
  getAePartnerAddressNode,
  getAePartnerErrors,
  getAePartyLegalEntityNodes,
  getAeSupplierTaxSchemeNodes,
} from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/res_partner.py and
// account_edi_xml_pint_ae.py (Odoo 20 @ 67611077d3ee).

describe('partner errors (res_partner.py:26-47)', () => {
  test('no registration identifier, no error', () => {
    expect(getAePartnerErrors({})).toEqual([]);
    expect(getAePartnerErrors({ registrationIdentifierType: 'PAS' })).toEqual([]);
  });

  test('a Passport needs its issuing country', () => {
    expect(
      getAePartnerErrors({ registrationIdentifier: 'P123', registrationIdentifierType: 'PAS' }),
    ).toEqual([
      {
        message:
          'Partner(s) with a Passport registration identifier should have their Passport Issuing Country set.',
        errorCode: 'l10n_ae_pint_partner_passport_issuing_country_missing',
        level: 'danger',
      },
    ]);
    expect(
      getAePartnerErrors({
        registrationIdentifier: 'P123',
        registrationIdentifierType: 'PAS',
        passportIssuingCountryCode: 'ES',
      }),
    ).toEqual([]);
  });

  test('a Commercial/Trade license needs its authority name', () => {
    expect(
      getAePartnerErrors({ registrationIdentifier: 'L123', registrationIdentifierType: 'TL' }),
    ).toEqual([
      {
        message:
          'Partner(s) with a Commercial/Trade License registration identifier should have their Authority Name set.',
        errorCode: 'l10n_ae_pint_partner_authority_name_missing',
        level: 'danger',
      },
    ]);
  });

  test('Emirates ID and Cabinet Decision need nothing more', () => {
    expect(
      getAePartnerErrors({ registrationIdentifier: '784-1', registrationIdentifierType: 'EID' }),
    ).toEqual([]);
    expect(
      getAePartnerErrors({ registrationIdentifier: 'CD1', registrationIdentifierType: 'CD' }),
    ).toEqual([]);
  });
});

describe('country subentity (account_edi_xml_pint_ae.py:8-16, 161-170)', () => {
  test('each emirate maps to its 3-letter code', () => {
    const cases = [
      ['AZ', 'AUH'],
      ['AJ', 'AJM'],
      ['DU', 'DXB'],
      ['FU', 'FUJ'],
      ['RK', 'RAK'],
      ['SH', 'SHJ'],
      ['UQ', 'UAQ'],
    ] as const;
    for (const [stateCode, emirate] of cases) {
      expect(getAeCountrySubentity(stateCode, 'ignored')).toBe(emirate);
    }
  });

  test('an unknown state code keeps its name', () => {
    expect(getAeCountrySubentity('XX', 'Somewhere')).toBe('Somewhere');
    expect(getAeCountrySubentity(null, 'Somewhere')).toBe('Somewhere');
  });

  test('the address node is only touched for an AE state', () => {
    const base = { 'cbc:CountrySubentity': { _text: 'Dubai' }, 'cbc:CityName': { _text: 'Dubai' } };
    expect(
      getAePartnerAddressNode(base, { countryCode: 'AE', stateCode: 'DU', stateName: 'Dubai' }),
    ).toEqual({
      'cbc:CountrySubentity': { _text: 'DXB' },
      'cbc:CityName': { _text: 'Dubai' },
    });
    expect(
      getAePartnerAddressNode(base, { countryCode: 'SA', stateCode: 'DU', stateName: 'Dubai' }),
    ).toEqual(base);
    expect(getAePartnerAddressNode(base, { countryCode: 'AE' })).toEqual(base);
  });
});

describe('party legal entity (account_edi_xml_pint_ae.py:463-485)', () => {
  test('a Trade license carries its type and authority', () => {
    // tests/test_files/.../standard_tax_invoice.xml:39-42.
    expect(
      getAePartyLegalEntityNodes({
        name: 'AE Partner',
        registrationIdentifier: '112345678900003',
        registrationIdentifierType: 'TL',
        authorityName: 'Trade License issuing Authority',
      }),
    ).toEqual([
      {
        'cbc:RegistrationName': { _text: 'AE Partner' },
        'cbc:CompanyID': {
          _text: '112345678900003',
          schemeAgencyID: 'TL',
          schemeAgencyName: 'Trade License issuing Authority',
        },
      },
    ]);
  });

  test('a Passport carries the issuing country code', () => {
    expect(
      getAePartyLegalEntityNodes({
        name: 'AE Partner',
        registrationIdentifier: 'P123',
        registrationIdentifierType: 'PAS',
        passportIssuingCountryCode: 'ES',
      })[0]['cbc:CompanyID'],
    ).toEqual({ _text: 'P123', schemeAgencyID: 'PAS', schemeAgencyName: 'ES' });
  });

  test('no identifier leaves a textless CompanyID', () => {
    expect(getAePartyLegalEntityNodes({ name: 'AE Partner' })).toEqual([
      {
        'cbc:RegistrationName': { _text: 'AE Partner' },
        'cbc:CompanyID': { _text: null },
      },
    ]);
  });
});

describe('routing identifiers (account_edi_xml_pint_ae.py:113-159)', () => {
  test('a seller without VAT exports its 0235 identifier as TIN', () => {
    expect(
      getAeSupplierTaxSchemeNodes({ routingScheme: '0235', routingEndpoint: '1005010990' }),
    ).toEqual([
      {
        'cbc:CompanyID': { _text: '1005010990' },
        'cac:TaxScheme': { 'cbc:ID': { _text: 'TIN' } },
      },
    ]);
  });

  test('a seller with VAT, another scheme or no endpoint keeps the parent nodes', () => {
    expect(
      getAeSupplierTaxSchemeNodes({
        vat: '100501099000003',
        routingScheme: '0235',
        routingEndpoint: '1005010990',
      }),
    ).toBeUndefined();
    expect(
      getAeSupplierTaxSchemeNodes({ routingScheme: '9930', routingEndpoint: '1005010990' }),
    ).toBeUndefined();
    expect(getAeSupplierTaxSchemeNodes({ routingScheme: '0235' })).toBeUndefined();
  });

  test('a buyer identifier is exported for an ICD scheme 0xxx', () => {
    expect(
      getAeCustomerPartyIdentificationNodes({
        countryCode: 'AE',
        routingScheme: '0235',
        routingEndpoint: '1005010990',
      }),
    ).toEqual([{ 'cbc:ID': { _text: '1005010990', schemeID: '0235' } }]);
  });

  test('a UAE buyer with VAT keeps only its VAT', () => {
    expect(
      getAeCustomerPartyIdentificationNodes({
        countryCode: 'AE',
        vat: '100501099000003',
        routingScheme: '0235',
        routingEndpoint: '1005010990',
      }),
    ).toBeUndefined();
  });

  test('a foreign buyer exports its identifier even with a VAT', () => {
    expect(
      getAeCustomerPartyIdentificationNodes({
        countryCode: 'SA',
        vat: '300000000000003',
        routingScheme: '0235',
        routingEndpoint: '1005010990',
      }),
    ).toEqual([{ 'cbc:ID': { _text: '1005010990', schemeID: '0235' } }]);
  });

  test('a Peppol scheme (99xx or letters) is not an ICD scheme', () => {
    expect(
      getAeCustomerPartyIdentificationNodes({ routingScheme: '9930', routingEndpoint: 'X' }),
    ).toBeUndefined();
    expect(
      getAeCustomerPartyIdentificationNodes({ routingScheme: '0088', routingEndpoint: 'X' }),
    ).toEqual([{ 'cbc:ID': { _text: 'X', schemeID: '0088' } }]);
  });

  test('the buyer tax scheme is emptied without a VAT', () => {
    expect(getAeCustomerTaxSchemeNodes(false)).toEqual([]);
    expect(getAeCustomerTaxSchemeNodes(true)).toBeUndefined();
  });
});
