import { describe, expect, test } from 'bun:test';

import {
  cleanImportPartnerVals,
  exportInvoiceFilename,
  getCiusroImportFileType,
  getDocumentTypeCodeNode,
  setCustomizationId,
  setLineItemCommodityClassification,
  truncateItemNameDescription,
  truncateNote,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_ro_edi/models/account_edi_xml_ubl_ciusro.py
// and account_move.py:70-83. Expected texts are the from_odoo XML vectors.

describe('document values (account_edi_xml_ubl_ciusro.py:31-191)', () => {
  test('export filename replaces slashes', () => {
    expect(exportInvoiceFilename('INV/2017/00001')).toBe('INV_2017_00001_cius_ro.xml');
    expect(exportInvoiceFilename('RINV/2017/00001')).toBe('RINV_2017_00001_cius_ro.xml');
  });

  test('only a refund gets a document type code', () => {
    expect(getDocumentTypeCodeNode('out_refund')).toEqual({ _text: '50' });
    expect(getDocumentTypeCodeNode('out_invoice')).toBeUndefined();
  });

  test('customization id is the CIUS-RO one', () => {
    const node = setCustomizationId({ 'cbc:CustomizationID': { _text: 'peppol' } });
    expect(node['cbc:CustomizationID']).toEqual({
      _text: 'urn:cen.eu:en16931:2017#compliant#urn:efactura.mfinante.ro:CIUS-RO:1.0.1',
    });
  });

  test('CPV code becomes the item classification code', () => {
    expect(setLineItemCommodityClassification({}, '03000000-1')).toEqual({
      'cac:CommodityClassification': {
        'cbc:ItemClassificationCode': { _text: '03000000-1', listID: 'STI' },
      },
    });
  });

  test('item name and description are capped to 100/200 characters', () => {
    const item = {
      'cbc:Name': {
        _text:
          'A product name that is longer than 100 characters in order to trigger a rejection of the invoice by the SPV.',
      },
      'cbc:Description': {
        _text:
          'A product description that is longer than 200 characters in order to trigger a rejection of the invoice by the SPV. The product description should be trimmed to 200 characters if it is too long in order to pass the validation from the SPV.',
      },
    };
    truncateItemNameDescription(item);
    expect(item['cbc:Name']._text).toBe(
      'A product name that is longer than 100 characters in order to trigger a rejection of the invoice by ',
    );
    expect(item['cbc:Description']._text).toBe(
      'A product description that is longer than 200 characters in order to trigger a rejection of the invoice by the SPV. The product description should be trimmed to 200 characters if it is too long in ord',
    );
  });

  test('truncation counts code points', () => {
    const item = { 'cbc:Name': { _text: '😀'.repeat(101) } };
    truncateItemNameDescription(item);
    expect([...(item['cbc:Name']._text as string)]).toHaveLength(100);
  });

  test('note is capped to 300 characters', () => {
    const document = {
      'cbc:Note': {
        _text:
          'A note that is longer than 300 charracters in order to trigger a rejection of the invoice by the SPV. With this extra line, this note will exceed the limit of 300 characters that are authorized by the SPV. A note should be trimmed to 300 characters if it is too long in order to pass the validation from the SPV.',
      },
    };
    truncateNote(document);
    expect(document['cbc:Note']._text).toBe(
      'A note that is longer than 300 charracters in order to trigger a rejection of the invoice by the SPV. With this extra line, this note will exceed the limit of 300 characters that are authorized by the SPV. A note should be trimmed to 300 characters if it is too long in order to pass the validation f',
    );
  });

  test('a CIUS-RO customization id identifies the Romanian builder', () => {
    expect(
      getCiusroImportFileType({
        isAttachedDocument: false,
        isCrossIndustryInvoice: false,
        customizationId: 'urn:cen.eu:en16931:2017#compliant#urn:efactura.mfinante.ro:CIUS-RO:1.0.1',
      }),
    ).toBe('account.edi.xml.ubl_ro');
    expect(
      getCiusroImportFileType({
        isAttachedDocument: false,
        isCrossIndustryInvoice: false,
        customizationId:
          'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
      }),
    ).toBe('account.edi.xml.ubl_bis3');
    expect(
      getCiusroImportFileType({ isAttachedDocument: false, isCrossIndustryInvoice: true }),
    ).toBe('account.edi.xml.cii');
  });

  test('an email routing endpoint is dropped on import', () => {
    expect(cleanImportPartnerVals({ routingIdentifier: 'office@example.ro', name: 'X' })).toEqual({
      routingIdentifier: false,
      name: 'X',
    });
    expect(cleanImportPartnerVals({ routingIdentifier: 'RO123', name: 'X' })).toEqual({
      routingIdentifier: 'RO123',
      name: 'X',
    });
  });
});
