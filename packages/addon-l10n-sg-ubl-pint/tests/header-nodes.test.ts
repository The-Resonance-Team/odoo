import { describe, expect, test } from 'bun:test';

import {
  pintSgAddInvoiceHeaderNodes,
  pintSgCustomizationIdNode,
  type PintSgHeaderInvoice,
} from '@odoo/addon-l10n-sg-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_sg_ubl_pint/models/account_edi_xml_pint_sg.py:37-66
// and tests/expected_xmls/invoice.xml. The expected invoice is in EUR for an
// SGD company: 2000 EUR untaxed is 1000.0 SGD signed and 2180 EUR total is
// 1090.0 SGD signed.

const MULTI_CURRENCY: PintSgHeaderInvoice = {
  uuid: 'bba85984-40cb-576d-be8f-3283ebb16412',
  currencyName: 'EUR',
  companyCurrencyName: 'SGD',
  amountUntaxedSigned: 1000.0,
  amountTotalSigned: 1090.0,
};

describe('PINT SG header nodes (_add_invoice_header_nodes)', () => {
  test('the profile id and the document uuid are always written', () => {
    const documentNode = {
      'cbc:CustomizationID': { _text: 'urn:peppol:pint:billing-1@sg-1' },
      'cbc:ProfileID': { _text: 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0' },
      'cbc:ID': { _text: 'INV/2019/00001' },
    };
    const result = pintSgAddInvoiceHeaderNodes(documentNode, {
      ...MULTI_CURRENCY,
      currencyName: 'SGD',
    });
    expect(result['cbc:ProfileID']).toEqual({ _text: 'urn:peppol:bis:billing' });
    expect(result['cbc:UUID']).toEqual({ _text: MULTI_CURRENCY.uuid });
    expect(result['cbc:ID']).toEqual({ _text: 'INV/2019/00001' });
    // Odoo mutates the document node; the port returns a copy.
    expect(documentNode['cbc:ProfileID']).toEqual({
      _text: 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0',
    });
    expect(documentNode).not.toHaveProperty('cbc:UUID');
  });

  test('another invoice currency adds the accounting-currency totals', () => {
    const result = pintSgAddInvoiceHeaderNodes({}, MULTI_CURRENCY);
    expect(result['cac:AdditionalDocumentReference']).toEqual([
      {
        'cbc:ID': { _text: 'SGD' },
        'cbc:DocumentTypeCode': { _text: 'sgdtotal-excl-gst' },
        'cbc:DocumentDescription': { _text: 1000.0 },
      },
      {
        'cbc:ID': { _text: 'SGD' },
        'cbc:DocumentTypeCode': { _text: 'sgdtotal-incl-gst' },
        'cbc:DocumentDescription': { _text: 1090.0 },
      },
    ]);
  });

  test('the company currency keeps an existing reference list', () => {
    const existing = { 'cbc:ID': { _text: 'kept' } };
    const result = pintSgAddInvoiceHeaderNodes(
      { 'cac:AdditionalDocumentReference': [existing] },
      { ...MULTI_CURRENCY, currencyName: 'SGD' },
    );
    expect(result['cac:AdditionalDocumentReference']).toEqual([existing]);
  });

  test('another invoice currency replaces the reference list', () => {
    const result = pintSgAddInvoiceHeaderNodes(
      { 'cac:AdditionalDocumentReference': [{ 'cbc:ID': { _text: 'old' } }] },
      MULTI_CURRENCY,
    );
    expect(result['cac:AdditionalDocumentReference']).toHaveLength(2);
    expect(result['cac:AdditionalDocumentReference']).not.toContainEqual({
      'cbc:ID': { _text: 'old' },
    });
  });
});

describe('PINT SG customization id node (_ubl_add_customization_id_node)', () => {
  test('the PINT SG id replaces the BIS3 text and keeps the other keys', () => {
    const documentNode = {
      'cbc:CustomizationID': {
        _text: 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
        schemeID: 'kept',
      },
      'cbc:ProfileID': { _text: 'urn:peppol:bis:billing' },
    };
    const result = pintSgCustomizationIdNode(documentNode);
    expect(result['cbc:CustomizationID']).toEqual({
      _text: 'urn:peppol:pint:billing-1@sg-1',
      schemeID: 'kept',
    });
    expect(result['cbc:ProfileID']).toEqual({ _text: 'urn:peppol:bis:billing' });
    expect(documentNode['cbc:CustomizationID']._text).toBe(
      'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
    );
  });

  test('a missing node is created', () => {
    expect(pintSgCustomizationIdNode({})['cbc:CustomizationID']).toEqual({
      _text: 'urn:peppol:pint:billing-1@sg-1',
    });
  });
});
