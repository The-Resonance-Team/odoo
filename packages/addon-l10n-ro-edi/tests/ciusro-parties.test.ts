import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_VAT,
  formatSectorRo,
  getCiusroPartnerAddressNode,
  getCustomerPartyLegalEntityNodes,
  getCustomerPartyTaxSchemeNodes,
  getCustomerVat,
  getSupplierPartyLegalEntityNodes,
  getSupplierPartyTaxSchemeNodes,
  hasVat,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_ro_edi/models/account_edi_xml_ubl_ciusro.py.
// Expected node values are transcribed from the ciusro_*.xml test files.

describe('VAT helpers (account_edi_xml_ubl_ciusro.py:9-23)', () => {
  test('hasVat needs a value longer than one character', () => {
    expect(hasVat('RO1234567897')).toBe(true);
    expect(hasVat('R')).toBe(false);
    expect(hasVat('')).toBe(false);
    expect(hasVat(null)).toBe(false);
  });

  test('formatSectorRo upper-cases and removes spaces', () => {
    expect(formatSectorRo('Sector 3')).toBe('SECTOR3');
    expect(formatSectorRo('sector1')).toBe('SECTOR1');
  });

  test('getCustomerVat prefixes a foreign VAT without a country prefix', () => {
    expect(getCustomerVat({ vat: '300000000000003', countryCode: 'SA' })).toBe('SA300000000000003');
    expect(getCustomerVat({ vat: '123456789', countryCode: 'GR' })).toBe('EL123456789');
    expect(getCustomerVat({ vat: 'RO1234567897', countryCode: 'RO' })).toBe('RO1234567897');
    expect(getCustomerVat({ vat: 'SA300000000000003', countryCode: 'SA' })).toBe(
      'SA300000000000003',
    );
  });

  test('getCustomerVat falls back on the RO_VAT additional identifier', () => {
    expect(
      getCustomerVat({
        vat: null,
        countryCode: 'RO',
        additionalIdentifiers: { RO_VAT: 'RO999' },
      }),
    ).toBe('RO999');
  });
});

describe('party nodes (account_edi_xml_ubl_ciusro.py:52-158)', () => {
  test('address with a state sets the RO state subentity and the sector city', () => {
    const node = getCiusroPartnerAddressNode({
      street: 'Rolling Roast, 88',
      city: 'Sector 3',
      zip: '010101',
      stateName: 'București',
      stateCode: 'B',
      countryCode: 'RO',
    });
    expect(node['cbc:StreetName']).toEqual({ _text: 'Rolling Roast, 88' });
    expect(node['cbc:CityName']).toEqual({ _text: 'SECTOR3' });
    expect(node['cbc:CountrySubentity']).toEqual({ _text: 'RO-B' });
    expect(node['cbc:PostalZone']).toEqual({ _text: '010101' });
  });

  test('address outside Bucharest keeps the city', () => {
    const node = getCiusroPartnerAddressNode({
      city: 'Cluj-Napoca',
      stateName: 'Cluj',
      stateCode: 'CJ',
      countryCode: 'RO',
    });
    expect(node['cbc:CityName']).toEqual({ _text: 'Cluj-Napoca' });
    expect(node['cbc:CountrySubentity']).toEqual({ _text: 'RO-CJ' });
  });

  test('address without a state is left as the base node', () => {
    const node = getCiusroPartnerAddressNode({
      city: 'Bucharest',
      stateName: 'București',
      countryCode: 'RO',
    });
    expect(node['cbc:CityName']).toEqual({ _text: 'Bucharest' });
    expect(node['cbc:CountrySubentity']).toEqual({ _text: 'București' });
  });

  test('supplier tax scheme uses the VAT, then RO_VAT, then RO_EN', () => {
    expect(getSupplierPartyTaxSchemeNodes({ vat: 'RO1234567897' })).toEqual([
      {
        'cbc:CompanyID': { _text: 'RO1234567897' },
        'cac:TaxScheme': { 'cbc:ID': { _text: 'VAT' } },
      },
    ]);
    expect(
      getSupplierPartyTaxSchemeNodes({ vat: null, additionalIdentifiers: { RO_VAT: 'RO777' } }),
    ).toEqual([
      {
        'cbc:CompanyID': { _text: 'RO777' },
        'cac:TaxScheme': { 'cbc:ID': { _text: 'VAT' } },
      },
    ]);
    // The no-prefix company registry number is not an EU VAT.
    expect(
      getSupplierPartyTaxSchemeNodes({
        vat: null,
        additionalIdentifiers: { RO_EN: '1234567897' },
      }),
    ).toEqual([
      {
        'cbc:CompanyID': { _text: '1234567897' },
        'cac:TaxScheme': { 'cbc:ID': { _text: 'NOT_EU_VAT' } },
      },
    ]);
    expect(getSupplierPartyTaxSchemeNodes({ vat: null })).toEqual([]);
  });

  test('supplier legal entity is the RO VAT, else RO_EN, else absent', () => {
    expect(getSupplierPartyLegalEntityNodes({ vat: 'RO1234567897', name: 'Hudson' })).toEqual([
      {
        'cbc:RegistrationName': { _text: 'Hudson' },
        'cbc:CompanyID': { _text: 'RO1234567897', schemeID: null },
      },
    ]);
    expect(
      getSupplierPartyLegalEntityNodes({
        vat: null,
        name: 'Hudson',
        additionalIdentifiers: { RO_EN: '1234567897' },
      }),
    ).toEqual([
      {
        'cbc:RegistrationName': { _text: 'Hudson' },
        'cbc:CompanyID': { _text: '1234567897', schemeID: null },
      },
    ]);
    expect(getSupplierPartyLegalEntityNodes({ vat: null, name: 'Hudson' })).toEqual([]);
  });

  test('customer without VAT gets the default VAT placeholder', () => {
    expect(getCustomerPartyTaxSchemeNodes({ vat: null, countryCode: 'RO' })).toEqual([
      {
        'cbc:CompanyID': { _text: DEFAULT_VAT },
        'cac:TaxScheme': { 'cbc:ID': { _text: 'NOT_EU_VAT' } },
      },
    ]);
    expect(getCustomerPartyLegalEntityNodes({ vat: null, name: 'Roasted' })).toEqual([
      {
        'cbc:RegistrationName': { _text: 'Roasted' },
        'cbc:CompanyID': { _text: DEFAULT_VAT, schemeID: null },
      },
    ]);
  });

  test('customer with a foreign VAT keeps its country prefix', () => {
    expect(getCustomerPartyTaxSchemeNodes({ vat: '300000000000003', countryCode: 'SA' })).toEqual([
      {
        'cbc:CompanyID': { _text: 'SA300000000000003' },
        'cac:TaxScheme': { 'cbc:ID': { _text: 'VAT' } },
      },
    ]);
    expect(
      getCustomerPartyLegalEntityNodes({
        vat: '300000000000003',
        countryCode: 'SA',
        name: 'C',
      }),
    ).toEqual([
      {
        'cbc:RegistrationName': { _text: 'C' },
        'cbc:CompanyID': { _text: 'SA300000000000003', schemeID: null },
      },
    ]);
  });
});
