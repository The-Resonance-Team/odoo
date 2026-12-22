import { describe, expect, test } from 'bun:test';

import {
  getPartyIdentificationNodes,
  getPartyLegalEntityNode,
  getAccountingSupplierTaxSchemeNode,
  getTaxRepresentativePartyNode,
  getLinePriceNode,
  htmlEscape,
  getImportNarration,
  isAllowedNoteCode,
} from '../index';

describe('UBL party, price and narration nodes (account_edi_xml_ubl_21_fr.py:187-267; account_edi_ubl.py:6-20)', () => {
  test('party identification is set only for a truthy identifier', () => {
    expect(getPartyIdentificationNodes({})).toBeNull();
    expect(getPartyIdentificationNodes({ scheme: '0225', value: '968515759' })).toEqual([
      { 'cbc:ID': { _text: '968515759', schemeID: '0225' } },
    ]);
  });

  test('legal entity carries the SIREN under scheme 0002', () => {
    expect(getPartyLegalEntityNode({ registrationName: 'ACME', siren: '968515759' })).toEqual({
      'cac:PartyLegalEntity': {
        'cbc:RegistrationName': { _text: 'ACME' },
        'cbc:CompanyID': { _text: '968515759', schemeID: '0002' },
      },
    });
  });

  test('a partner without VAT falls back to TAX with its SIRET', () => {
    expect(getAccountingSupplierTaxSchemeNode({ vat: null, siret: '96851575905808' })).toEqual({
      'cac:PartyTaxScheme': [
        {
          'cbc:CompanyID': { _text: '96851575905808' },
          'cac:TaxScheme': { 'cbc:ID': { _text: 'TAX' } },
        },
      ],
    });
    expect(
      getAccountingSupplierTaxSchemeNode({ vat: '/', siret: '96851575905808' }),
    ).not.toBeNull();
    expect(
      getAccountingSupplierTaxSchemeNode({ vat: 'FR23334175221', siret: '96851575905808' }),
    ).toBeNull();
    expect(getAccountingSupplierTaxSchemeNode({ vat: null, siret: null })).toBeNull();
  });

  test('tax representative node drops the country name', () => {
    const node = getTaxRepresentativePartyNode({
      taxUnitName: 'company_1_data',
      taxUnitVat: 'FR05677404089',
      addressNode: {
        'cac:Country': {
          'cbc:IdentificationCode': { _text: 'FR' },
          'cbc:Name': { _text: 'France' },
        },
      },
    });
    const party = node['cac:TaxRepresentativeParty'] as Record<string, Record<string, unknown>>;
    expect(party['cac:PartyName']).toEqual({ 'cbc:Name': { _text: 'company_1_data' } });
    expect(
      (party['cac:PostalAddress'] as Record<string, Record<string, unknown>>)['cac:Country'],
    ).toEqual({
      'cbc:IdentificationCode': { _text: 'FR' },
      'cbc:Name': null,
    });
    expect(party['cac:PartyTaxScheme']).toEqual({
      'cbc:CompanyID': { _text: 'FR05677404089' },
      'cac:TaxScheme': { 'cbc:ID': { _text: 'VAT' } },
    });
  });

  test('line price rounds to at most 6 decimals and at least 1', () => {
    const node = getLinePriceNode({ priceAmount: 12.3456789, currencyName: 'EUR' });
    const price = node['cac:Price'] as Record<
      string,
      Record<string, unknown> | Record<string, unknown>[]
    >;
    expect((price['cbc:PriceAmount'] as Record<string, unknown>)._text).toBe('12.345679');
    expect(
      (
        (price['cac:AllowanceCharge'] as Record<string, unknown>)['cbc:BaseAmount'] as Record<
          string,
          unknown
        >
      )._text,
    ).toBe('12.345679');
    const ten = getLinePriceNode({ priceAmount: 10, currencyName: 'EUR' });
    expect(
      ((ten['cac:Price'] as Record<string, unknown>)['cbc:PriceAmount'] as Record<string, unknown>)
        ._text,
    ).toBe('10.0');
  });

  test('html escape matches markupsafe', () => {
    expect(htmlEscape('a&b<c>d\'e"f')).toBe('a&amp;b&lt;c&gt;d&#39;e&#34;f');
  });

  test('import narration strips allowed markers and escapes notes', () => {
    expect(getImportNarration(['#PMT#Hello', '#AAB#World'])).toBe('<p>Hello</p><p>World</p>');
    expect(getImportNarration(['#PMT#<b>Hi</b>'])).toBe('<p>&lt;b&gt;Hi&lt;/b&gt;</p>');
    expect(getImportNarration(['#ABC#kept'])).toBe('<p>#ABC#kept</p>');
    expect(isAllowedNoteCode('PMT')).toBe(true);
    expect(isAllowedNoteCode('ABC')).toBe(false);
  });
});
