import { describe, expect, test } from 'bun:test';

import {
  defaultExtraEdis,
  downloadFacturaeAction,
  esFacturaeRequested,
  facturaeLegalDocument,
  facturaePrintItem,
  getReversalRef,
  isEsFacturaeApplicable,
  isSpanishMove,
  placeholderMailAttachment,
  shouldSetPartnerEdiFormat,
} from '@odoo/addon-l10n-es-edi-facturae';

// Sources: odoo-old/addons/l10n_es_edi_facturae/models/account_move_send.py,
// models/account_move.py:834-844 and 897-920, wizard/account_move_reversal.py
// and wizard/account_move_send_wizard.py (Odoo 20 @ 67611077d3ee).

const applicable = {
  hasInvoicePdfReport: false,
  hasFacturaeXml: false,
  invoiceType: 'F1',
  isInvoice: true,
  countryCode: 'ES',
  hasFacturaeCertificate: true,
};

describe('isEsFacturaeApplicable (account_move_send.py:13-22)', () => {
  test('a Spanish invoice with a certificate and no documents yet', () => {
    expect(isEsFacturaeApplicable(applicable)).toBe(true);
  });

  test('every condition can block it', () => {
    expect(isEsFacturaeApplicable({ ...applicable, hasInvoicePdfReport: true })).toBe(false);
    expect(isEsFacturaeApplicable({ ...applicable, hasFacturaeXml: true })).toBe(false);
    expect(isEsFacturaeApplicable({ ...applicable, invoiceType: 'F2' })).toBe(false);
    expect(isEsFacturaeApplicable({ ...applicable, invoiceType: 'R5' })).toBe(false);
    expect(isEsFacturaeApplicable({ ...applicable, isInvoice: false })).toBe(false);
    expect(isEsFacturaeApplicable({ ...applicable, countryCode: 'BE' })).toBe(false);
    expect(isEsFacturaeApplicable({ ...applicable, hasFacturaeCertificate: false })).toBe(false);
  });
});

describe('defaultExtraEdis (account_move_send.py:36-46)', () => {
  test('Facturae is removed unless the partner opted in', () => {
    expect(defaultExtraEdis(['es_facturae', 'ubl'], null)).toEqual(['ubl']);
    expect(defaultExtraEdis(['es_facturae', 'ubl'], 'es_facturae')).toEqual(['es_facturae', 'ubl']);
    expect(defaultExtraEdis(['ubl'], null)).toEqual(['ubl']);
  });

  test('only the first occurrence is removed, like list.remove', () => {
    expect(defaultExtraEdis(['es_facturae', 'es_facturae'], null)).toEqual(['es_facturae']);
  });
});

describe('esFacturaeRequested (account_move_send.py:52, 96)', () => {
  test('by extra edi or by the partner format', () => {
    expect(esFacturaeRequested({ extraEdis: ['es_facturae'], invoiceEdiFormat: null })).toBe(true);
    expect(esFacturaeRequested({ extraEdis: [], invoiceEdiFormat: 'es_facturae' })).toBe(true);
    expect(esFacturaeRequested({ extraEdis: [], invoiceEdiFormat: 'ubl' })).toBe(false);
  });
});

describe('shouldSetPartnerEdiFormat (account_move_send_wizard.py:7-17)', () => {
  test('only a checked es_facturae box', () => {
    expect(shouldSetPartnerEdiFormat({ es_facturae: { checked: true } })).toBe(true);
    expect(shouldSetPartnerEdiFormat({ es_facturae: { checked: false } })).toBe(false);
    expect(shouldSetPartnerEdiFormat({})).toBe(false);
    expect(shouldSetPartnerEdiFormat(null)).toBe(false);
  });
});

describe('getReversalRef (account_move_reversal.py:13-24)', () => {
  test('a Spanish move with a reason gets the reversal ref', () => {
    expect(
      getReversalRef({
        countryCode: 'ES',
        reasonCode: '01',
        moveName: 'INV/2023/00001',
        reasonDescription: 'Invoice number',
      }),
    ).toBe('Reversal of: INV/2023/00001, Invoice number');
  });

  test('another country or no reason code leaves the ref alone', () => {
    expect(
      getReversalRef({
        countryCode: 'BE',
        reasonCode: '01',
        moveName: 'X',
        reasonDescription: 'Invoice number',
      }),
    ).toBeNull();
    expect(
      getReversalRef({
        countryCode: 'ES',
        reasonCode: null,
        moveName: 'X',
        reasonDescription: 'Invoice number',
      }),
    ).toBeNull();
  });
});

describe('isSpanishMove (account_move_reversal.py:26-33)', () => {
  test('only ES moves get the wizard reason code', () => {
    expect(isSpanishMove('ES')).toBe(true);
    expect(isSpanishMove('BE')).toBe(false);
    expect(isSpanishMove(null)).toBe(false);
  });
});

describe('downloadFacturaeAction (account_move.py:834-844)', () => {
  test('only the invoices with a Facturae XML are in the URL', () => {
    expect(
      downloadFacturaeAction([
        { id: 10, hasFacturaeXml: true },
        { id: 11, hasFacturaeXml: false },
        { id: 12, hasFacturaeXml: true },
      ]),
    ).toEqual({
      type: 'ir.actions.act_url',
      url: '/account/download_invoice_documents/10,12/facturae',
      target: 'download',
    });
  });

  test('none with XML is null (Odoo False)', () => {
    expect(downloadFacturaeAction([{ id: 10, hasFacturaeXml: false }])).toBeNull();
    expect(downloadFacturaeAction([])).toBeNull();
  });
});

describe('facturaePrintItem (account_move.py:909-920)', () => {
  test('the print item of test_download_facturae_xml_functionality', () => {
    expect(facturaePrintItem([{ id: 42, hasFacturaeXml: true }])).toEqual({
      key: 'download_xml_facturae',
      description: 'Factura-e XML',
      type: 'ir.actions.act_url',
      url: '/account/download_invoice_documents/42/facturae',
      target: 'download',
    });
  });

  test('null when no invoice has a XML', () => {
    expect(facturaePrintItem([{ id: 42, hasFacturaeXml: false }])).toBeNull();
  });
});

describe('facturaeLegalDocument (account_move.py:897-907)', () => {
  test('an attachment is the legal document', () => {
    expect(
      facturaeLegalDocument('facturae', { name: 'INV_1_facturae_signed.xml', raw: '<x/>' }),
    ).toEqual([{ filename: 'INV_1_facturae_signed.xml', filetype: 'xml', content: '<x/>' }]);
  });

  test('no attachment is an empty list, another filetype defers to super', () => {
    expect(facturaeLegalDocument('facturae', null)).toEqual([]);
    expect(facturaeLegalDocument('pdf', { name: 'a', raw: 'b' })).toBeNull();
  });
});

describe('placeholderMailAttachment (account_move_send.py:68-88)', () => {
  test('the placeholder uses the signed filename', () => {
    expect(placeholderMailAttachment('INV/2023/00001')).toEqual({
      id: 'placeholder_INV_2023_00001_facturae_signed.xml',
      name: 'INV_2023_00001_facturae_signed.xml',
      mimetype: 'application/xml',
      placeholder: true,
    });
  });
});
