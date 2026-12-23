// Odoo 20 source: odoo-old/addons/sale_pdf_quote_builder/models/product_document.py:20-33,
// sale_order_line.py:29-64 and tests/test_pdf_quote_builder.py:187-282.
import { describe, expect, test } from 'bun:test';

import {
  assembleAvailableProductDocuments,
  buildAvailableProductDocumentDomain,
  filterSelectedProductDocuments,
  isAvailableProductDocument,
  shouldParseProductDocument,
} from '../index';

describe('shouldParseProductDocument (_compute_form_field_ids, product_document.py:20-33)', () => {
  test('only content with a PDF mimetype is parsed', () => {
    expect(shouldParseProductDocument({ hasRaw: true, mimetype: 'application/pdf' })).toBe(true);
    expect(shouldParseProductDocument({ hasRaw: true, mimetype: 'text/plain' })).toBe(false);
    expect(shouldParseProductDocument({ hasRaw: false, mimetype: 'application/pdf' })).toBe(false);
    expect(shouldParseProductDocument({ hasRaw: true, mimetype: null })).toBe(false);
  });
});

describe('isAvailableProductDocument (_compute_available_product_document_ids, sale_order_line.py:44-48)', () => {
  test('a stored non-empty PDF binary is available', () => {
    expect(
      isAvailableProductDocument({
        type: 'binary',
        fileSize: 10,
        mimetype: 'application/pdf',
      }),
    ).toBe(true);
  });

  test('other attachments are not available', () => {
    // test_non_pdf_attachment_not_available_in_quote_builder
    expect(
      isAvailableProductDocument({ type: 'binary', fileSize: 5, mimetype: 'text/plain' }),
    ).toBe(false);
    expect(
      isAvailableProductDocument({ type: 'binary', fileSize: 0, mimetype: 'application/pdf' }),
    ).toBe(false);
    expect(
      isAvailableProductDocument({ type: 'url', fileSize: 5, mimetype: 'application/pdf' }),
    ).toBe(false);
  });
});

describe('buildAvailableProductDocumentDomain (_compute_available_product_document_ids, sale_order_line.py:44-56)', () => {
  test('the availability leaves then product and template alternatives', () => {
    expect(buildAvailableProductDocumentDomain({ productIds: [1n], templateIds: [2n] })).toEqual([
      ['type', '=', 'binary'],
      ['file_size', '>', 0],
      ['mimetype', '=', 'application/pdf'],
      '|',
      '&',
      ['res_model', '=', 'product.product'],
      ['res_id', 'in', [1n]],
      '&',
      ['res_model', '=', 'product.template'],
      ['res_id', 'in', [2n]],
    ]);
  });
});

describe('assembleAvailableProductDocuments (_compute_available_product_document_ids, sale_order_line.py:58-64)', () => {
  test('groups keep their order and product documents come before template ones', () => {
    // test_available_documents_order
    const groups = [
      { resModel: 'product.product', resId: 1n, sequence: 5, ids: [10n] },
      { resModel: 'product.template', resId: 2n, sequence: 1, ids: [11n] },
      { resModel: 'product.product', resId: 1n, sequence: 9, ids: [12n] },
    ];
    expect(assembleAvailableProductDocuments(groups, { productId: 1n, templateId: 2n })).toEqual([
      10n,
      12n,
      11n,
    ]);
  });

  test('other products documents are ignored', () => {
    // test_available_documents_multiple_products
    const groups = [{ resModel: 'product.product', resId: 3n, sequence: 1, ids: [10n] }];
    expect(assembleAvailableProductDocuments(groups, { productId: 1n, templateId: 2n })).toEqual(
      [],
    );
    expect(assembleAvailableProductDocuments(groups, { productId: 3n, templateId: null })).toEqual([
      10n,
    ]);
  });

  test('no product and no template yields no document', () => {
    const groups = [{ resModel: 'product.product', resId: 1n, sequence: 1, ids: [10n] }];
    expect(
      assembleAvailableProductDocuments(groups, { productId: null, templateId: null }),
    ).toEqual([]);
  });
});

describe('filterSelectedProductDocuments (_onchange_product, sale_order_line.py:29-37)', () => {
  test('selected documents are kept only while available', () => {
    // test_onchange_product_removes_previously_selected_documents
    expect(filterSelectedProductDocuments([1n, 2n], [2n, 3n])).toEqual([2n]);
    expect(filterSelectedProductDocuments([1n], [])).toEqual([]);
  });
});
