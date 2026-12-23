import { describe, expect, test } from 'bun:test';

import { rsPartyNodeOverrides, splitRsVat, splitVat } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_rs_edi/models/account_edi_xml_ubl_21_rs.py
// and odoo-old/odoo/tools/business_data.py.

describe('split_vat (business_data.py:34-73, called with RS at account_edi_xml_ubl_21_rs.py:41)', () => {
  test('strips the Serbian prefix from the test fixture VATs', () => {
    expect(splitRsVat('RS101134702')).toEqual({ countryCode: 'RS', vatNumber: '101134702' });
    expect(splitRsVat('RS111032440')).toEqual({ countryCode: 'RS', vatNumber: '111032440' });
  });

  test('cleans spaces, dots and dashes before stripping the prefix', () => {
    expect(splitRsVat(' rs 101.134-702 ')).toEqual({ countryCode: 'RS', vatNumber: '101134702' });
  });

  test('an empty or placeholder VAT has an empty number', () => {
    expect(splitRsVat(null)).toEqual({ countryCode: 'RS', vatNumber: '' });
    expect(splitRsVat(undefined)).toEqual({ countryCode: 'RS', vatNumber: '' });
    expect(splitRsVat('/')).toEqual({ countryCode: 'RS', vatNumber: '' });
    expect(splitRsVat('na')).toEqual({ countryCode: 'RS', vatNumber: '' });
    expect(splitRsVat('NA')).toEqual({ countryCode: 'RS', vatNumber: '' });
  });

  test('the default country code wins over the VAT prefix', () => {
    expect(splitRsVat('DE123456789')).toEqual({ countryCode: 'RS', vatNumber: 'DE123456789' });
  });

  test('without a default the prefix is the country and stdnum compact is used', () => {
    expect(splitVat('BE0477472701', '', () => 'COMPACT')).toEqual({
      countryCode: 'BE',
      vatNumber: 'COMPACT',
    });
  });

  test('a failing compact falls back to prefix stripping', () => {
    expect(
      splitVat('BE0477472701', '', () => {
        throw new Error('stdnum failed');
      }),
    ).toEqual({ countryCode: 'BE', vatNumber: '0477472701' });
    expect(splitVat('BE0477472701')).toEqual({ countryCode: 'BE', vatNumber: '0477472701' });
  });
});

describe('_get_party_node (account_edi_xml_ubl_21_rs.py:36-60)', () => {
  const checkAll = (): boolean => true;

  test('the supplier fixture writes EndpointID, tax scheme and registration number', () => {
    expect(
      rsPartyNodeOverrides({
        vat: 'RS101134702',
        countryCode: 'RS',
        registrationNumber: '87654321',
        checkVatNumber: checkAll,
      }),
    ).toEqual({
      'cbc:EndpointID': { _text: '101134702', schemeID: '9948' },
      'cac:PartyTaxScheme': { 'cbc:CompanyID': { _text: 'RS101134702' } },
      'cac:PartyLegalEntity': { 'cbc:CompanyID': { _text: '87654321' } },
    });
  });

  test('the customer fixture writes its own EndpointID and registration number', () => {
    const node = rsPartyNodeOverrides({
      vat: 'RS111032440',
      countryCode: 'RS',
      registrationNumber: '12345678',
      checkVatNumber: checkAll,
    });
    expect(node['cbc:EndpointID']).toEqual({ _text: '111032440', schemeID: '9948' });
    expect(node['cac:PartyTaxScheme']).toEqual({ 'cbc:CompanyID': { _text: 'RS111032440' } });
    expect(node['cac:PartyLegalEntity']).toEqual({ 'cbc:CompanyID': { _text: '12345678' } });
  });

  test('public funds add the JBKJS PartyIdentification for a Serbian partner', () => {
    const node = rsPartyNodeOverrides({
      vat: 'RS101134702',
      countryCode: 'RS',
      publicFunds: '12345',
      checkVatNumber: checkAll,
    });
    expect(node['cac:PartyIdentification']).toEqual({ 'cbc:ID': { _text: 'JBKJS: 12345' } });
  });

  test('public funds outside Serbia are ignored', () => {
    const node = rsPartyNodeOverrides({
      vat: 'DE123456789',
      countryCode: 'DE',
      publicFunds: '12345',
      checkVatNumber: checkAll,
    });
    expect(node['cac:PartyIdentification']).toBeUndefined();
  });

  test('a failing VAT check leaves the tax-scheme company id alone', () => {
    const node = rsPartyNodeOverrides({
      vat: 'RS101134702',
      countryCode: 'RS',
      checkVatNumber: () => false,
    });
    expect(node['cac:PartyTaxScheme']).toBeUndefined();
  });

  test('the VAT check receives the split country and number', () => {
    const seen: string[] = [];
    rsPartyNodeOverrides({
      vat: 'RS101134702',
      countryCode: 'RS',
      checkVatNumber: (countryCode, vatNumber) => {
        seen.push(countryCode, vatNumber);
        return true;
      },
    });
    expect(seen).toEqual(['RS', '101134702']);
  });

  test('an unset registration number stays a null text node', () => {
    const node = rsPartyNodeOverrides({ countryCode: 'RS', checkVatNumber: checkAll });
    expect(node['cbc:EndpointID']).toEqual({ _text: '', schemeID: '9948' });
    expect(node['cac:PartyLegalEntity']).toEqual({ 'cbc:CompanyID': { _text: null } });
  });
});
