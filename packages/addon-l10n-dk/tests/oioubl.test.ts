import { describe, expect, test } from 'bun:test';

import {
  DANISH_NATIONAL_IT_AND_TELECOM_AGENCY_ID,
  SCHEME_ID_MAPPING,
  UBL_TO_OIOUBL_TAX_CATEGORY_ID_MAPPING,
  formatVatNumber,
  oioublAddressNodes,
  oioublCurrencyDecimalPlaces,
  oioublCustomizationId,
  oioublDocumentTypeCodeNode,
  oioublExportFilename,
  oioublInvoiceTypeCodeNode,
  oioublDropFinancialInstitutionAddress,
  oioublLinePriceAmount,
  oioublPartyIdentificationNode,
  oioublPartyLegalEntityCompanyIdNode,
  oioublPartyTaxSchemeNodes,
  oioublPaymentMeansCodeNode,
  oioublPrepaidAmountNode,
  oioublProfileIdNode,
  oioublTaxCategoryIdNode,
  oioublTaxCategoryNode,
  oioublTaxExclusiveAmount,
  oioublTaxSchemeNode,
  oioublTaxSubtotalNode,
} from '../index';

describe('OIOUBL constants', () => {
  test('the Danish agency id and scheme mappings', () => {
    expect(DANISH_NATIONAL_IT_AND_TELECOM_AGENCY_ID).toBe('320');
    expect(SCHEME_ID_MAPPING).toEqual({
      '0088': 'GLN',
      '0184': 'DK:CVR',
      '9918': 'IBAN',
      '0198': 'DK:SE',
    });
    expect(UBL_TO_OIOUBL_TAX_CATEGORY_ID_MAPPING['S']).toBe('StandardRated');
    expect(UBL_TO_OIOUBL_TAX_CATEGORY_ID_MAPPING['AE']).toBe('ReverseCharge');
    expect(UBL_TO_OIOUBL_TAX_CATEGORY_ID_MAPPING['E']).toBe('ZeroRated');
    expect(UBL_TO_OIOUBL_TAX_CATEGORY_ID_MAPPING['K']).toBe('ReverseCharge');
  });

  test('VAT numbers are space-free and country-prefixed when numeric', () => {
    expect(formatVatNumber('DK', ' 12 34 56 74')).toBe('DK12345674');
    expect(formatVatNumber('DK', 'DK12345674')).toBe('DK12345674');
    expect(formatVatNumber('BE', '0897223670')).toBe('BE0897223670');
    expect(formatVatNumber('FR', null)).toBe('');
    expect(formatVatNumber(null, '12345674')).toBe('12345674');
  });

  test('filename, decimals and customization id', () => {
    expect(oioublExportFilename('INV/2017/00001')).toBe('INV_2017_00001_oioubl_21.xml');
    expect(oioublCurrencyDecimalPlaces()).toBe(2);
    expect(oioublCustomizationId()).toBe('OIOUBL-2.1');
    expect(oioublCustomizationId('selfbilling')).toBeNull();
  });
});

describe('OIOUBL header nodes', () => {
  test('profile id', () => {
    expect(oioublProfileIdNode()).toEqual({
      _text: 'Procurement-BilSim-1.0',
      schemeID: 'urn:oioubl:id:profileid-1.6',
      schemeAgencyID: '320',
    });
  });

  test('invoice and credit note type codes are exclusive', () => {
    expect(oioublInvoiceTypeCodeNode('invoice')).toEqual({
      invoice: {
        _text: 380,
        listID: 'urn:oioubl:codelist:invoicetypecode-1.2',
        listAgencyID: '320',
      },
      creditNote: null,
    });
    expect(oioublInvoiceTypeCodeNode('credit_note')).toEqual({
      invoice: null,
      creditNote: {
        _text: 381,
        listID: 'urn:oioubl:codelist:invoicetypecode-1.2',
        listAgencyID: '320',
      },
    });
  });

  test('document type code follows the move type', () => {
    expect(oioublDocumentTypeCodeNode('out_invoice')).toEqual({
      _text: '380',
      listAgencyID: '6',
      listID: 'UN/ECE 1001',
    });
    expect(oioublDocumentTypeCodeNode('out_refund')['_text']).toBe('381');
  });
});

describe('OIOUBL address and party nodes', () => {
  test('the address is split and marked StructuredDK', () => {
    expect(oioublAddressNodes('Paradisæblevej, 10')).toEqual({
      'cbc:AddressFormatCode': {
        _text: 'StructuredDK',
        listAgencyID: '320',
        listID: 'urn:oioubl:codelist:addressformatcode-1.1',
      },
      'cbc:StreetName': { _text: 'Paradisæblevej' },
      'cbc:BuildingNumber': { _text: '10' },
    });
  });

  test('the legal entity company id falls back to the VAT', () => {
    expect(
      oioublPartyLegalEntityCompanyIdNode({
        countryCode: 'DK',
        vat: 'DK12345674',
        legalValue: null,
      }),
    ).toEqual({ _text: 'DK12345674', schemeID: 'DK:CVR' });
    expect(
      oioublPartyLegalEntityCompanyIdNode({
        countryCode: 'BE',
        vat: 'BE0897223670',
        legalValue: null,
      }),
    ).toEqual({ _text: 'BE0897223670', schemeID: 'ZZZ' });
    expect(
      oioublPartyLegalEntityCompanyIdNode({
        countryCode: 'FR',
        vat: 'FR23334175221',
        legalValue: '40678483500521',
      }),
    ).toEqual({ _text: 'FR40678483500521', schemeID: 'ZZZ' });
  });

  test('party tax scheme needs a real VAT', () => {
    expect(oioublPartyTaxSchemeNodes('DK12345674')).toEqual({
      'cbc:CompanyID': { _text: 'DK12345674', schemeID: 'DK:SE' },
      'cac:TaxScheme': {
        'cbc:ID': { _text: 63, schemeID: 'urn:oioubl:id:taxschemeid-1.5' },
        'cbc:Name': { _text: 'Moms' },
      },
    });
    expect(oioublPartyTaxSchemeNodes('BE0897223670')?.['cbc:CompanyID']).toEqual({
      _text: 'BE0897223670',
      schemeID: 'ZZZ',
    });
    expect(oioublPartyTaxSchemeNodes(null)).toBeNull();
    expect(oioublPartyTaxSchemeNodes('/')).toBeNull();
  });

  test('endpoint and party identification prefix DK for CVR and SE', () => {
    expect(
      oioublPartyIdentificationNode({
        identifierType: '0184',
        identifierValue: '12345674',
        partnerRef: null,
      }),
    ).toEqual({
      endpointId: { _text: 'DK12345674', schemeID: 'DK:CVR' },
      partyIdentification: { 'cbc:ID': { _text: 'DK12345674', schemeID: 'DK:CVR' } },
    });
    expect(
      oioublPartyIdentificationNode({
        identifierType: '0088',
        identifierValue: '5798009811512',
        partnerRef: null,
      }).endpointId,
    ).toEqual({ _text: '5798009811512', schemeID: 'GLN' });
    expect(
      oioublPartyIdentificationNode({
        identifierType: '0184',
        identifierValue: null,
        partnerRef: 'REF-1',
      }),
    ).toEqual({
      endpointId: null,
      partyIdentification: { 'cbc:ID': { _text: 'DKREF-1', schemeID: 'DK:CVR' } },
    });
  });

  test('an unmapped identifier type is a programming error', () => {
    expect(() =>
      oioublPartyIdentificationNode({
        identifierType: '9999',
        identifierValue: 'x',
        partnerRef: null,
      }),
    ).toThrow('unknown Nemhandel identifier type 9999');
  });
});

describe('OIOUBL tax and totals nodes', () => {
  test('tax category maps the UBL id', () => {
    expect(oioublTaxCategoryIdNode('S')).toEqual({
      _text: 'StandardRated',
      schemeID: 'urn:oioubl:id:taxcategoryid-1.3',
      schemeAgencyID: '320',
    });
    expect(oioublTaxSchemeNode()).toEqual({
      'cbc:ID': { _text: 63, schemeID: 'urn:oioubl:id:taxschemeid-1.5' },
      'cbc:Name': { _text: 'Moms' },
    });
  });

  test('TaxExclusiveAmount is the tax only, at two decimals', () => {
    expect(oioublTaxExclusiveAmount({ taxInclusiveAmount: 1250, taxExclusiveAmount: 1000 })).toBe(
      '250.00',
    );
  });

  test('a zero PrepaidAmount is dropped', () => {
    expect(oioublPrepaidAmountNode('0.00')).toBeNull();
    expect(oioublPrepaidAmountNode('10.00')).toEqual({ _text: '10.00' });
    expect(oioublPrepaidAmountNode(null)).toBeNull();
  });

  test('payment means code is 1/unknown', () => {
    expect(oioublPaymentMeansCodeNode()).toEqual({ _text: 1, name: 'unknown' });
  });

  test('the tax category node has no Name and the subtotal no Percent', () => {
    expect(oioublTaxCategoryNode('S')).toEqual({
      'cbc:ID': {
        _text: 'StandardRated',
        schemeID: 'urn:oioubl:id:taxcategoryid-1.3',
        schemeAgencyID: '320',
      },
      'cac:TaxScheme': {
        'cbc:ID': { _text: 63, schemeID: 'urn:oioubl:id:taxschemeid-1.5' },
        'cbc:Name': { _text: 'Moms' },
      },
      'cbc:Name': null,
    });
    expect(oioublTaxSubtotalNode({ 'cbc:Percent': 25, 'cbc:TaxAmount': 5 })).toEqual({
      'cbc:TaxAmount': 5,
    });
  });

  test('the financial institution address is dropped only under all conditions', () => {
    const all = {
      invoiceBankInSupplierBanks: true,
      hasFinancialAccount: true,
      hasBranch: true,
      hasInstitution: true,
    };
    expect(oioublDropFinancialInstitutionAddress(all)).toBe(true);
    expect(oioublDropFinancialInstitutionAddress({ ...all, hasBranch: false })).toBe(false);
    expect(
      oioublDropFinancialInstitutionAddress({ ...all, invoiceBankInSupplierBanks: false }),
    ).toBe(false);
  });

  test('the line price is the discounted gross unit price', () => {
    expect(oioublLinePriceAmount({ grossPriceUnit: 500, discount: 10, precisionDigits: 2 })).toBe(
      450,
    );
    expect(oioublLinePriceAmount({ grossPriceUnit: 100, discount: 0, precisionDigits: 2 })).toBe(
      100,
    );
  });
});
