import { describe, expect, test } from 'bun:test';

import {
  canExportSelfbilling,
  classifyUblCiiImportFileType,
  defineDocumentType,
  exportInvoiceFilename,
  getCiiDocumentNsmap,
  getCustomizationId,
  getDocumentTemplate,
  getDocumentType,
  getDocumentTypeFromMoveType,
  getTagsForDocumentType,
  getUbl20DocumentNsmap,
  getUblDocumentNsmap,
  invoiceLineItemNodeRequireDescription,
  isCustomerBehindChorusPro,
  isDocument,
  isDocumentAllowanceCharge,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_ubl_cii/models/.

describe('document type values (account_edi_common.py:204-214)', () => {
  test('define, read and test the document type', () => {
    const values = defineDocumentType({}, 'invoice');
    expect(getDocumentType(values)).toBe('invoice');
    expect(isDocument(values, 'invoice', 'credit_note')).toBe(true);
    expect(isDocument(values, 'credit_note')).toBe(false);
    expect(getDocumentType({})).toBeUndefined();
  });
});

describe('UBL document shapes (account_edi_xml_ubl_20.py:53-106)', () => {
  test('templates per document type', () => {
    expect(getDocumentTemplate('invoice')).toBe('Invoice');
    expect(getDocumentTemplate('credit_note')).toBe('CreditNote');
    expect(getDocumentTemplate('debit_note')).toBe('DebitNote');
    expect(getDocumentTemplate('order')).toBeUndefined();
  });

  test('namespace maps', () => {
    expect(getUbl20DocumentNsmap('invoice')?.['']).toBe(
      'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
    );
    expect(getUbl20DocumentNsmap('order')).toBeDefined();
    expect(getUbl20DocumentNsmap('self_invoice')).toBeUndefined();
    expect(getUblDocumentNsmap('self_invoice')?.['']).toBe(
      'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
    );
    expect(getUblDocumentNsmap('self_credit_note')?.['']).toBe(
      'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2',
    );
    expect(getUblDocumentNsmap('debit_note')).toBeUndefined();
    expect(getCiiDocumentNsmap().rsm).toBe(
      'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100',
    );
  });

  test('tags per document type', () => {
    expect(getTagsForDocumentType('invoice')).toEqual({
      documentTypeCode: 'cbc:InvoiceTypeCode',
      monetaryTotal: 'cac:LegalMonetaryTotal',
      documentLine: 'cac:InvoiceLine',
      lineQuantity: 'cbc:InvoicedQuantity',
    });
    expect(getTagsForDocumentType('debit_note')).toEqual({
      documentTypeCode: null,
      monetaryTotal: 'cac:RequestedMonetaryTotal',
      documentLine: 'cac:DebitNoteLine',
      lineQuantity: 'cbc:DebitedQuantity',
    });
    expect(getTagsForDocumentType('order')?.lineQuantity).toBe('cbc:Quantity');
  });

  test('document allowance charge is an early payment line', () => {
    expect(isDocumentAllowanceCharge({ specialType: 'early_payment' })).toBe(true);
    expect(isDocumentAllowanceCharge({})).toBe(false);
  });

  test('the base builder never requires an item description', () => {
    expect(invoiceLineItemNodeRequireDescription()).toBe(false);
  });

  test('move types map to invoice-side document types', () => {
    expect(getDocumentTypeFromMoveType('out_invoice')).toBe('invoice');
    expect(getDocumentTypeFromMoveType('out_refund')).toBe('credit_note');
    expect(getDocumentTypeFromMoveType('in_invoice')).toBe('self_invoice');
    expect(getDocumentTypeFromMoveType('in_refund')).toBe('self_credit_note');
    expect(getDocumentTypeFromMoveType('entry')).toBeUndefined();
  });
});

describe('import file classification (account_move.py:214-242)', () => {
  const base = { isAttachedDocument: false, isCrossIndustryInvoice: false };

  test('root elements win', () => {
    expect(classifyUblCiiImportFileType({ ...base, isAttachedDocument: true })).toBe(
      'account.edi.xml.ubl.attached_document',
    );
    expect(classifyUblCiiImportFileType({ ...base, isCrossIndustryInvoice: true })).toBe(
      'account.edi.xml.cii',
    );
  });

  test('customization ids select the national formats', () => {
    expect(classifyUblCiiImportFileType({ ...base, customizationId: 'urn:x:xrechnung:x' })).toBe(
      'account.edi.xml.ubl_de',
    );
    expect(
      classifyUblCiiImportFileType({
        ...base,
        customizationId: 'urn:cen.eu:en16931:2017#compliant#urn:fdc:nen.nl:nlcius:v1.0',
      }),
    ).toBe('account.edi.xml.ubl_nl');
    expect(
      classifyUblCiiImportFileType({
        ...base,
        customizationId:
          'urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:aunz:3.0',
      }),
    ).toBe('account.edi.xml.ubl_a_nz');
    expect(
      classifyUblCiiImportFileType({
        ...base,
        customizationId:
          'urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:sg:3.0',
      }),
    ).toBe('account.edi.xml.ubl_sg');
    expect(
      classifyUblCiiImportFileType({
        ...base,
        customizationId:
          'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
      }),
    ).toBe('account.edi.xml.ubl_bis3');
  });

  test('the UBL version selects UBL 2.0 and 2.1', () => {
    expect(classifyUblCiiImportFileType({ ...base, ublVersionId: '2.0' })).toBe(
      'account.edi.xml.ubl_20',
    );
    for (const version of ['2.1', '2.2', '2.3']) {
      expect(classifyUblCiiImportFileType({ ...base, ublVersionId: version })).toBe(
        'account.edi.xml.ubl_21',
      );
    }
  });

  test('a generic EN16931 customization is BIS3, unknown is null', () => {
    expect(
      classifyUblCiiImportFileType({ ...base, customizationId: 'urn:cen.eu:en16931:2017' }),
    ).toBe('account.edi.xml.ubl_bis3');
    expect(classifyUblCiiImportFileType(base)).toBeNull();
  });
});

describe('export filenames (account_edi_xml_ubl_*.py)', () => {
  test('the move name slash is replaced', () => {
    expect(exportInvoiceFilename({ format: 'ubl_20', invoiceName: 'INV/2026/1' })).toBe(
      'INV_2026_1_ubl_20.xml',
    );
    expect(exportInvoiceFilename({ format: 'ubl_21', invoiceName: 'INV/1' })).toBe(
      'INV_1_ubl_21.xml',
    );
    expect(exportInvoiceFilename({ format: 'ubl_bis3', invoiceName: 'INV/1' })).toBe(
      'INV_1_ubl_bis3.xml',
    );
    expect(exportInvoiceFilename({ format: 'xrechnung', invoiceName: 'INV/1' })).toBe(
      'INV_1_xrechnung.xml',
    );
    expect(exportInvoiceFilename({ format: 'nlcius', invoiceName: 'INV/1' })).toBe(
      'INV_1_nlcius.xml',
    );
    expect(exportInvoiceFilename({ format: 'ubl_a_nz', invoiceName: 'INV/1' })).toBe(
      'INV_1_a_nz.xml',
    );
    expect(exportInvoiceFilename({ format: 'ubl_sg', invoiceName: 'INV/1' })).toBe('INV_1_sg.xml');
  });

  test('E-FFF prefixes the VAT and strips non-word characters', () => {
    expect(
      exportInvoiceFilename({ format: 'efff', invoiceName: 'INV/2026-1', companyVat: 'BE0477' }),
    ).toBe('efff_BE0477_INV20261.xml');
    expect(exportInvoiceFilename({ format: 'efff', invoiceName: 'INV-1' })).toBe('efff_INV1.xml');
  });

  test('Factur-X is ZUGFeRD for a German customer', () => {
    expect(
      exportInvoiceFilename({ format: 'facturx', invoiceName: 'INV/1', customerCountryCode: 'DE' }),
    ).toBe('INV_1_zugferd.xml');
    expect(
      exportInvoiceFilename({ format: 'facturx', invoiceName: 'INV/1', customerCountryCode: 'FR' }),
    ).toBe('INV_1_factur_x.xml');
    expect(exportInvoiceFilename({ format: 'zugferd', invoiceName: 'INV/1' })).toBe(
      'INV_1_zugferd.xml',
    );
  });
});

describe('Peppol customization ids (account_edi_xml_ubl_bis3.py:35-58 and national formats)', () => {
  test('only BIS3 has a self-billing customization at the pin', () => {
    expect(getCustomizationId('ubl_bis3', 'billing')).toBe(
      'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
    );
    expect(getCustomizationId('ubl_bis3', 'selfbilling')).toBe(
      'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:selfbilling:3.0',
    );
    expect(getCustomizationId('xrechnung', 'billing')).toBe(
      'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0',
    );
    expect(getCustomizationId('xrechnung', 'selfbilling')).toBeUndefined();
  });

  test('self-billing export follows the customization', () => {
    expect(canExportSelfbilling(getCustomizationId('ubl_bis3', 'selfbilling'))).toBe(true);
    expect(canExportSelfbilling(getCustomizationId('xrechnung', 'selfbilling'))).toBe(false);
  });

  test('Chorus Pro is the 0009:11000201100044 routing id', () => {
    expect(
      isCustomerBehindChorusPro({ routingScheme: '0009', routingEndpoint: '11000201100044' }),
    ).toBe(true);
    expect(isCustomerBehindChorusPro({ routingScheme: '0009', routingEndpoint: '1' })).toBe(false);
    expect(isCustomerBehindChorusPro({})).toBe(false);
  });
});
