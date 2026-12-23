// Odoo 20 source: odoo-old/addons/sale_pdf_quote_builder/models/quotation_document.py:13-53,
// sale_order.py:11-85, controllers/quotation_document.py:21-49 and
// tests/test_pdf_quote_builder.py:166-186, 283-354, 365-398.
import { describe, expect, test } from 'bun:test';

import {
  buildDefaultQuotationDocumentDomain,
  computeIsPdfQuoteBuilderAvailable,
  DOCUMENT_TYPE_SELECTION,
  filterAvailableQuotationDocuments,
  planQuotationDocumentsOnTemplateChange,
  planUploadDocumentValues,
  QUOTATION_DOCUMENT_DEFAULTS,
  QUOTATION_DOCUMENT_ORDER,
  shouldParseQuotationDocument,
} from '../index';

describe('quotation.document values', () => {
  test('the document type selection, defaults and order', () => {
    expect(DOCUMENT_TYPE_SELECTION).toEqual([
      { value: 'header', label: 'Header' },
      { value: 'footer', label: 'Footer' },
    ]);
    expect(QUOTATION_DOCUMENT_DEFAULTS).toEqual({
      documentType: 'header',
      active: true,
      sequence: 10,
      addByDefault: false,
    });
    expect(QUOTATION_DOCUMENT_ORDER).toBe('document_type desc, sequence, name');
  });

  test('only a document with content is parsed', () => {
    expect(shouldParseQuotationDocument({ hasRaw: true })).toBe(true);
    expect(shouldParseQuotationDocument({ hasRaw: false })).toBe(false);
  });
});

describe('filterAvailableQuotationDocuments (_compute_available_quotation_document_ids, sale_order.py:39-56)', () => {
  const documents = [
    { id: 1n, quotationTemplateIds: [] as bigint[] },
    { id: 2n, quotationTemplateIds: [7n] },
    { id: 3n, quotationTemplateIds: [8n] },
  ];

  test('a template-less document is available to every order', () => {
    expect(filterAvailableQuotationDocuments(documents, null).map((doc) => doc.id)).toEqual([1n]);
  });

  test('a templated document is available only to its template', () => {
    expect(filterAvailableQuotationDocuments(documents, 7n).map((doc) => doc.id)).toEqual([1n, 2n]);
    expect(filterAvailableQuotationDocuments(documents, 8n).map((doc) => doc.id)).toEqual([1n, 3n]);
  });
});

describe('computeIsPdfQuoteBuilderAvailable (_compute_is_pdf_quote_builder_available, sale_order.py:58-70)', () => {
  test('any available document makes the tab available', () => {
    expect(computeIsPdfQuoteBuilderAvailable(0, 0)).toBe(false);
    expect(computeIsPdfQuoteBuilderAvailable(1, 0)).toBe(true);
    expect(computeIsPdfQuoteBuilderAvailable(0, 1)).toBe(true);
  });
});

describe('planQuotationDocumentsOnTemplateChange (_onchange_sale_order_template_id, sale_order.py:72-85)', () => {
  test('unavailable selected documents are removed on template change', () => {
    // test_quotation_document_is_removed_on_template_change
    expect(
      planQuotationDocumentsOnTemplateChange({
        selectedIds: [1n],
        availableIds: [],
        templateDocuments: [],
        companyId: 2n,
      }),
    ).toEqual([]);
  });

  test('template documents are added only when add by default', () => {
    // test_quotation_document_is_added_iff_default / test_default_quotation_document_is_added_iff_available
    expect(
      planQuotationDocumentsOnTemplateChange({
        selectedIds: [],
        availableIds: [1n],
        templateDocuments: [{ id: 1n, companyId: null, addByDefault: true }],
        companyId: 2n,
      }),
    ).toEqual([1n]);
    expect(
      planQuotationDocumentsOnTemplateChange({
        selectedIds: [],
        availableIds: [1n],
        templateDocuments: [{ id: 1n, companyId: null, addByDefault: false }],
        companyId: 2n,
      }),
    ).toEqual([]);
  });

  test('a template document of another company is not added', () => {
    expect(
      planQuotationDocumentsOnTemplateChange({
        selectedIds: [],
        availableIds: [1n, 2n],
        templateDocuments: [
          { id: 1n, companyId: 9n, addByDefault: true },
          { id: 2n, companyId: 2n, addByDefault: true },
        ],
        companyId: 2n,
      }),
    ).toEqual([2n]);
  });

  test('kept documents preserve their order and are not duplicated', () => {
    expect(
      planQuotationDocumentsOnTemplateChange({
        selectedIds: [2n, 1n],
        availableIds: [1n, 2n, 3n],
        templateDocuments: [{ id: 1n, companyId: null, addByDefault: true }],
        companyId: 2n,
      }),
    ).toEqual([2n, 1n]);
  });
});

describe('buildDefaultQuotationDocumentDomain (_default_quotation_document_ids, sale_order.py:11-16)', () => {
  test('adds the template-less and default filters to the company domain', () => {
    expect(buildDefaultQuotationDocumentDomain([])).toEqual([
      ['quotation_template_ids', '=', false],
      ['add_by_default', '=', true],
    ]);
    expect(buildDefaultQuotationDocumentDomain([['company_id', 'in', [1n]]])).toEqual([
      ['company_id', 'in', [1n]],
      ['quotation_template_ids', '=', false],
      ['add_by_default', '=', true],
    ]);
  });
});

describe('planUploadDocumentValues (upload_document, controllers/quotation_document.py:22-32)', () => {
  test('without a template the current company is used', () => {
    // test_quotation_document_upload_no_template
    expect(planUploadDocumentValues({ companyId: 3n })).toEqual({ companyId: 3n });
  });

  test('with a template its company and id are used', () => {
    // test_quotation_document_upload_for_template
    expect(
      planUploadDocumentValues({
        template: { id: 5n, companyId: 9n },
        companyId: 3n,
      }),
    ).toEqual({ companyId: 9n, quotationTemplateIds: [5n] });
    expect(
      planUploadDocumentValues({
        template: { id: 5n, companyId: null },
        companyId: 3n,
      }),
    ).toEqual({ companyId: null, quotationTemplateIds: [5n] });
  });
});
