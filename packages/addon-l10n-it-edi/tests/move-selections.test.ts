import { describe, expect, test } from 'bun:test';
import {
  availableDocumentTypeCodes,
  documentTypeToAssign,
  downloadFatturapaUrl,
  goodsInItaly,
  invoiceLegalDocument,
  isProfessionalFees,
  isSelfInvoice,
  servicesOrGoods,
  showFetchInEInvoicesButton,
  showRefreshOutEInvoicesButton,
  suggestedInvoiceEdiFormat,
} from '@odoo/addon-l10n-it-edi';

describe('FatturaPA move selections', () => {
  test('services or goods comes from tax scopes then product types', () => {
    // account_move.py:1006-1023.
    expect(servicesOrGoods([{ productType: 'service' }])).toBe('service');
    expect(servicesOrGoods([{ productType: 'consu' }])).toBe('consu');
    expect(servicesOrGoods([{ taxScopes: ['service'] }, { productType: 'consu' }])).toBe('both');
    expect(servicesOrGoods([{ productType: 'service' }, { productType: 'consu' }])).toBe('both');
    expect(servicesOrGoods([{ taxScopes: ['consu'] }, { taxScopes: ['consu'] }])).toBe('consu');
    expect(servicesOrGoods([{ displayType: 'line_note' }])).toEqual([]);
    expect(servicesOrGoods([])).toEqual([]);
  });

  test('goods in Italy is the VJ3 tag intersection', () => {
    // account_move.py:1025-1038.
    expect(goodsInItaly(new Set(['VJ3']), new Set(['VJ3', 'VJ6']))).toBe(true);
    expect(goodsInItaly(new Set(['VJ6']), new Set(['VJ3']))).toBe(false);
    expect(goodsInItaly(new Set(), new Set(['VJ3']))).toBe(false);
  });

  test('professional fees need the tag on a real line account', () => {
    // account_move.py:1087-1101.
    expect(isProfessionalFees([{ accountTagIds: [3, 1] }], 1)).toBe(true);
    expect(isProfessionalFees([{ accountTagIds: [3] }], 1)).toBe(false);
    expect(isProfessionalFees([{ displayType: 'line_note', accountTagIds: [1] }], 1)).toBe(false);
    expect(isProfessionalFees([{ accountTagIds: [1] }], false)).toBe(false);
  });

  test('self invoices are purchases whose line tags hit the VJ report tags', () => {
    // account_move.py:216-235.
    expect(
      isSelfInvoice({ isPurchaseDocument: true, invoiceLineTagIds: [4, 5], vjLineTagIds: [5, 6] }),
    ).toBe(true);
    expect(
      isSelfInvoice({ isPurchaseDocument: true, invoiceLineTagIds: [4], vjLineTagIds: [5] }),
    ).toBe(false);
    expect(
      isSelfInvoice({ isPurchaseDocument: false, invoiceLineTagIds: [5], vjLineTagIds: [5] }),
    ).toBe(false);
  });

  test('a document type is only assigned to posted Italian moves without one', () => {
    // account_move.py:171-178.
    expect(
      documentTypeToAssign({
        countryCode: 'IT',
        hasDocumentType: false,
        state: 'posted',
        code: 'TD01',
      }),
    ).toBe('TD01');
    expect(
      documentTypeToAssign({
        countryCode: 'IT',
        hasDocumentType: true,
        state: 'posted',
        code: 'TD01',
      }),
    ).toBe(null);
    expect(
      documentTypeToAssign({
        countryCode: 'IT',
        hasDocumentType: false,
        state: 'draft',
        code: 'TD01',
      }),
    ).toBe(null);
    expect(
      documentTypeToAssign({
        countryCode: 'FR',
        hasDocumentType: false,
        state: 'posted',
        code: 'TD01',
      }),
    ).toBe(null);
    expect(
      documentTypeToAssign({
        countryCode: 'IT',
        hasDocumentType: false,
        state: 'posted',
        code: false,
      }),
    ).toBe(null);
  });

  test('available document types follow the move or debit note type', () => {
    // account_move.py:180-192.
    const documentTypes = [
      { code: 'TD01', moveTypes: ['in_invoice', 'out_invoice'] },
      { code: 'TD04', moveTypes: ['out_refund'] },
      { code: 'TD05', moveTypes: ['in_invoice', 'out_invoice'] },
    ];
    expect(
      availableDocumentTypeCodes({
        moveType: 'out_invoice',
        isDebitNote: false,
        isSaleDocument: true,
        documentTypes,
      }),
    ).toEqual(['TD01', 'TD05']);
    expect(
      availableDocumentTypeCodes({
        moveType: 'out_invoice',
        isDebitNote: true,
        isSaleDocument: true,
        documentTypes,
      }),
    ).toEqual(['TD01', 'TD04', 'TD05']);
    // No type matches: all of them.
    expect(
      availableDocumentTypeCodes({
        moveType: 'entry',
        isDebitNote: false,
        isSaleDocument: true,
        documentTypes,
      }),
    ).toEqual(['TD01', 'TD04', 'TD05']);
  });

  test('suggests the Italian EDI format for Italian partners', () => {
    // res_partner.py:233-239.
    expect(suggestedInvoiceEdiFormat('IT', 'ubl_bis3')).toBe('it_edi_xml');
    expect(suggestedInvoiceEdiFormat('FR', 'ubl_bis3')).toBe('ubl_bis3');
    expect(suggestedInvoiceEdiFormat(false, false)).toBe(false);
  });

  test('journal buttons show outside demo mode', () => {
    // account_journal.py:8-35.
    expect(
      showFetchInEInvoicesButton({
        isDefaultItalianPurchaseJournal: true,
        hasProxyUser: true,
        proxyMode: 'prod',
      }),
    ).toBe(true);
    expect(
      showFetchInEInvoicesButton({
        isDefaultItalianPurchaseJournal: true,
        hasProxyUser: true,
        proxyMode: 'demo',
      }),
    ).toBe(false);
    expect(
      showFetchInEInvoicesButton({
        isDefaultItalianPurchaseJournal: false,
        hasProxyUser: true,
        proxyMode: 'prod',
      }),
    ).toBe(false);
    expect(
      showRefreshOutEInvoicesButton({ journalType: 'sale', hasProxyUser: true, proxyMode: 'test' }),
    ).toBe(true);
    expect(
      showRefreshOutEInvoicesButton({
        journalType: 'purchase',
        hasProxyUser: true,
        proxyMode: 'test',
      }),
    ).toBe(false);
  });

  test('legal documents and the download URL', () => {
    // account_move.py:461-495.
    const content = new Uint8Array([60, 97, 47, 62]);
    expect(
      invoiceLegalDocument({
        filetype: 'fatturapa',
        hasAttachment: true,
        attachmentName: 'IT.xml',
        attachmentContent: content,
      }),
    ).toEqual([{ filename: 'IT.xml', filetype: 'xml', content }]);
    expect(
      invoiceLegalDocument({
        filetype: 'fatturapa',
        hasAttachment: false,
        attachmentName: 'IT.xml',
      }),
    ).toBe(null);
    expect(
      invoiceLegalDocument({ filetype: 'pdf', hasAttachment: true, attachmentName: 'IT.xml' }),
    ).toBe(null);
    expect(downloadFatturapaUrl([1, 2])).toBe('/account/download_invoice_documents/1,2/fatturapa');
    expect(downloadFatturapaUrl([])).toBe(false);
  });
});
