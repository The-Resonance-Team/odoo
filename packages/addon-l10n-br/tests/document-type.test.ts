import { describe, expect, test } from 'bun:test';

import {
  brDebitNoteDocumentType,
  brDocumentTypeForFirstProduct,
  brLastSequenceDocumentType,
  brNameInvoiceReport,
  brReversalDocumentType,
} from '@odoo/addon-l10n-br';

// Mirrors odoo-old/addons/l10n_br/models/account_move.py and
// wizard/account_move_reversal.py.
describe('document type decisions', () => {
  test('debit note reuses the origin document type', () => {
    expect(
      brDebitNoteDocumentType({ state: 'draft', countryCode: 'BR', debitOriginDocumentTypeId: 55 }),
    ).toBe(55);
    expect(
      brDebitNoteDocumentType({
        state: 'posted',
        countryCode: 'BR',
        debitOriginDocumentTypeId: 55,
      }),
    ).toBeNull();
    expect(
      brDebitNoteDocumentType({ state: 'draft', countryCode: 'US', debitOriginDocumentTypeId: 55 }),
    ).toBeNull();
    expect(
      brDebitNoteDocumentType({
        state: 'draft',
        countryCode: 'BR',
        debitOriginDocumentTypeId: null,
      }),
    ).toBeNull();
  });

  test('first product selects the service or goods document type', () => {
    const base = {
      countryCode: 'BR',
      useDocuments: true,
      productLineCount: 1,
      currentDocumentTypeId: 1,
      serviceDocumentTypeId: 70,
      goodsDocumentTypeId: 55,
    };
    expect(brDocumentTypeForFirstProduct({ ...base, firstProductType: 'service' })).toBe(70);
    expect(brDocumentTypeForFirstProduct({ ...base, firstProductType: 'consu' })).toBe(55);
    expect(brDocumentTypeForFirstProduct({ ...base, firstProductType: null })).toBe(1);
    expect(
      brDocumentTypeForFirstProduct({ ...base, productLineCount: 2, firstProductType: 'service' }),
    ).toBe(1);
    expect(
      brDocumentTypeForFirstProduct({ ...base, countryCode: 'AR', firstProductType: 'service' }),
    ).toBe(1);
  });

  test('last sequence filters on the document type in Brazil', () => {
    expect(brLastSequenceDocumentType('BR', true, 55)).toBe(55);
    expect(brLastSequenceDocumentType('BR', true, null)).toBe(0);
    expect(brLastSequenceDocumentType('BR', false, 55)).toBeNull();
    expect(brLastSequenceDocumentType('US', true, 55)).toBeNull();
  });

  test('invoice report and reversal decisions', () => {
    expect(brNameInvoiceReport('BR')).toBe('l10n_br.report_invoice_document');
    expect(brNameInvoiceReport('US')).toBeNull();
    expect(brReversalDocumentType(55, 'BR', 70)).toBe(70);
    expect(brReversalDocumentType(null, 'BR', 70)).toBeNull();
    expect(brReversalDocumentType(55, 'US', 70)).toBeNull();
  });
});
