import { describe, expect, test } from 'bun:test';

import {
  consolidatedAddressNode,
  consolidatedPartyNode,
  posCountrySubentityCode,
  type ConsolidatedAddressSnapshot,
  type ConsolidatedPartySnapshot,
} from '@odoo/addon-l10n-my-edi-pos';

const address: ConsolidatedAddressSnapshot = {
  street: '1 Wisma Dato Dagang',
  street2: 'Jln Raja Alang Kampung Bahru Mala',
  city: 'Kuala Lumpur',
  zip: '50300',
  stateName: 'Kuala Lumpur',
  stateCode: 'MY-14',
  countryCode: 'MY',
  countryName: 'Malaysia',
};

const supplier: ConsolidatedPartySnapshot = {
  id: 10,
  name: 'MY Test Company',
  displayName: 'MY Test Company',
  phone: '+60 12-345 6789',
  email: 'info@company.myexample.com',
  malaysianTin: null,
  vat: 'C2584563200',
  identificationType: 'BRN',
  identificationNumber: '202001234567',
  sstRegistrationNumber: 'SST-1;SST-2',
  ttxRegistrationNumber: 'TTX-1',
  industrialClassification: { code: '01111', name: 'Growing of crops' },
  address,
  commercialPartner: { ...address, name: 'MY Test Company', vat: 'C2584563200' },
};

const generalPublic: ConsolidatedPartySnapshot = {
  id: 20,
  name: 'General Public',
  displayName: 'General Public',
  phone: 'NA',
  email: null,
  malaysianTin: 'EI00000000010',
  vat: 'EI00000000010',
  identificationType: 'BRN',
  identificationNumber: 'NA',
  sstRegistrationNumber: 'SST-1',
  ttxRegistrationNumber: 'TTX-1',
  industrialClassification: null,
  address: { ...address, stateCode: 'MY-01', stateName: 'Johor', city: 'Johor Bahru' },
  commercialPartner: {
    ...address,
    stateCode: 'MY-01',
    stateName: 'Johor',
    city: 'Johor Bahru',
    name: 'General Public',
    vat: 'EI00000000010',
  },
};

describe('posCountrySubentityCode (account_edi_xml_ubl_my.py:347-351)', () => {
  test('the country prefix is removed', () => {
    expect(posCountrySubentityCode({ stateCode: 'MY-10', countryCode: 'MY' })).toBe('10');
  });

  test('a code without prefix is kept', () => {
    expect(posCountrySubentityCode({ stateCode: '10', countryCode: 'MY' })).toBe('10');
    expect(posCountrySubentityCode({ stateCode: null, countryCode: 'MY' })).toBe('');
  });

  test('no General Public 17 fallback exists in this node', () => {
    expect(posCountrySubentityCode({ stateCode: 'MY-14', countryCode: 'MY' })).toBe('14');
  });
});

describe('consolidatedAddressNode (account_edi_xml_ubl_my.py:341-370)', () => {
  test('the full address node with the ISO alpha-3 country', () => {
    expect(consolidatedAddressNode(address)).toEqual({
      'cac:AddressLine': [
        { 'cbc:Line': { _text: '1 Wisma Dato Dagang' } },
        { 'cbc:Line': { _text: 'Jln Raja Alang Kampung Bahru Mala' } },
      ],
      'cbc:CityName': { _text: 'Kuala Lumpur' },
      'cbc:PostalZone': { _text: '50300' },
      'cbc:CountrySubentity': { _text: 'Kuala Lumpur' },
      'cbc:CountrySubentityCode': { _text: '14' },
      'cac:Country': {
        'cbc:IdentificationCode': { listID: 'ISO3166-1', listAgencyID: '6', _text: 'MYS' },
        'cbc:Name': { _text: 'Malaysia' },
      },
    });
  });

  test('missing optional values become null in the node', () => {
    const node = consolidatedAddressNode({ countryCode: 'SG' });
    expect(node['cbc:CityName']).toEqual({ _text: null });
    expect(node['cac:AddressLine']).toEqual([
      { 'cbc:Line': { _text: null } },
      { 'cbc:Line': { _text: null } },
    ]);
    expect(node['cac:Country']['cbc:IdentificationCode']._text).toBe('SGP');
  });
});

describe('consolidatedPartyNode (account_edi_xml_ubl_my.py:271-339)', () => {
  test('the supplier node carries every identification and its classification', () => {
    const node = consolidatedPartyNode({ partner: supplier, role: 'supplier' });
    expect(node['cac:PartyIdentification']).toEqual([
      { 'cbc:ID': { _text: 'C2584563200', schemeID: 'TIN' } },
      { 'cbc:ID': { _text: '202001234567', schemeID: 'BRN' } },
      { 'cbc:ID': { _text: 'SST-1;SST-2', schemeID: 'SST' } },
      { 'cbc:ID': { _text: 'TTX-1', schemeID: 'TTX' } },
    ]);
    expect(node['cbc:IndustryClassificationCode']).toEqual({
      _text: '01111',
      name: 'Growing of crops',
    });
    expect(node['cac:PartyName']).toEqual({ 'cbc:Name': { _text: 'MY Test Company' } });
    expect(node['cac:Contact']).toEqual({
      'cbc:ID': { _text: 10 },
      'cbc:Name': { _text: 'MY Test Company' },
      'cbc:Telephone': { _text: '+60123456789' },
      'cbc:ElectronicMail': { _text: 'info@company.myexample.com' },
    });
    expect(node['cac:PartyTaxScheme']['cbc:CompanyID']).toEqual({ _text: 'C2584563200' });
    expect(node['cac:PartyTaxScheme']['cac:TaxScheme']).toEqual({ 'cbc:ID': { _text: 'VAT' } });
    expect(node['cac:PartyLegalEntity']['cbc:RegistrationName']).toEqual({
      _text: 'MY Test Company',
    });
  });

  test('the customer node has no industry classification', () => {
    expect(
      consolidatedPartyNode({ partner: generalPublic, role: 'customer' })[
        'cbc:IndustryClassificationCode'
      ],
    ).toBeNull();
  });

  test('SST and TTX do not require an identification number, and TTX applies to customers', () => {
    const node = consolidatedPartyNode({
      partner: {
        ...generalPublic,
        identificationType: null,
        identificationNumber: null,
      },
      role: 'customer',
    });
    expect(
      node['cac:PartyIdentification'].map((identification) => identification['cbc:ID'].schemeID),
    ).toEqual(['TIN', 'SST', 'TTX']);
  });

  test('the TIN falls back to the VAT', () => {
    const node = consolidatedPartyNode({
      partner: { ...supplier, malaysianTin: 'MY-TIN', vat: 'VAT' },
      role: 'supplier',
    });
    expect(node['cac:PartyIdentification'][0]['cbc:ID']._text).toBe('MY-TIN');
    // The registration id is the commercial partner's VAT, not the partner's.
    expect(node['cac:PartyTaxScheme']['cbc:CompanyID']._text).toBe('C2584563200');
  });
});
