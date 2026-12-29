// Odoo 20 source: odoo-old/addons/sale_pdf_quote_builder/models/sale_pdf_form_field.py:50-135,
// models/quotation_document.py:62-72 and tests/test_controllers.py:9-23.
import { describe, expect, test } from 'bun:test';

import {
  checkDocumentProcessable,
  checkDocumentTypeCompatibility,
  checkFieldPath,
  checkFormFieldName,
  checkPathPattern,
  checkQuotationDocumentPdf,
  NON_PDF_HEADER_FOOTER_ERROR,
  UNPROCESSABLE_PDF_ERROR,
  type FieldPathResolver,
} from '../index';

describe('checkFormFieldName (_check_form_field_name_follows_pattern, sale_pdf_form_field.py:50-74)', () => {
  test('alphanumerics, hyphens and underscores are valid', () => {
    expect(checkFormFieldName('custom_1')).toBeNull();
    expect(checkFormFieldName('field-name')).toBeNull();
    expect(checkFormFieldName('F1')).toBeNull();
  });

  test('spaces and points are invalid', () => {
    expect(checkFormFieldName('custom 1')).toContain('only contain alphanumerics');
    expect(checkFormFieldName('custom.1')).toContain('only contain alphanumerics');
  });

  test('the sol_id_ prefix is reserved to product document fields', () => {
    expect(checkFormFieldName('sol_id_1_product_document_id_2__name')).toContain(
      'can not start with "sol_id_"',
    );
  });
});

describe('checkPathPattern (_check_valid_and_existing_paths, sale_pdf_form_field.py:86-94)', () => {
  test('points are allowed in a path', () => {
    expect(checkPathPattern('order_id.order_line.product_id.name')).toBeNull();
  });

  test('a slash is invalid', () => {
    expect(checkPathPattern('order_id/name')).toContain('Invalid path order_id/name');
    expect(checkPathPattern('order id')).toContain('Invalid path');
  });
});

describe('checkFieldPath (_check_valid_and_existing_paths, sale_pdf_form_field.py:96-113)', () => {
  const resolver: FieldPathResolver = (modelName, fieldName) => {
    const fields: Record<string, Record<string, string | null>> = {
      'sale.order': { partner_id: 'res.partner', name: null, order_line: 'sale.order.line' },
      'res.partner': { name: null },
      'sale.order.line': { product_id: 'product.product' },
    };
    const field = fields[modelName]?.[fieldName];
    return {
      exists: field !== undefined,
      modelName,
      comodel: field ?? null,
    };
  };

  test('a path of existing relational fields is valid', () => {
    expect(checkFieldPath('partner_id.name', 'sale.order', resolver)).toBeNull();
    expect(checkFieldPath('order_line.product_id', 'sale.order', resolver)).toBeNull();
  });

  test('a missing field names the field and the model', () => {
    expect(checkFieldPath('unknown', 'sale.order', resolver)).toBe(
      "The field unknown doesn't exist on model sale.order",
    );
    expect(checkFieldPath('partner_id.unknown', 'sale.order', resolver)).toBe(
      "The field unknown doesn't exist on model res.partner",
    );
  });

  test('a non-relational field before the last segment is refused', () => {
    expect(checkFieldPath('name.unknown', 'sale.order', resolver)).toBe(
      'Please use only relational fields until the last value of your path.',
    );
  });
});

describe('checkDocumentTypeCompatibility (_check_document_type_and_document_linked_compatibility, sale_pdf_form_field.py:116-135)', () => {
  test('a document type may only be linked to documents of its own kind', () => {
    expect(
      checkDocumentTypeCompatibility({
        documentType: 'quotation_document',
        hasProductDocuments: true,
        hasQuotationDocuments: false,
      }),
    ).toContain("can't be linked to a quotation document");
    expect(
      checkDocumentTypeCompatibility({
        documentType: 'product_document',
        hasProductDocuments: false,
        hasQuotationDocuments: true,
      }),
    ).toContain("can't be linked to a product document");
  });

  test('matching links and no links are valid', () => {
    expect(
      checkDocumentTypeCompatibility({
        documentType: 'quotation_document',
        hasProductDocuments: false,
        hasQuotationDocuments: true,
      }),
    ).toBeNull();
    expect(
      checkDocumentTypeCompatibility({
        documentType: 'product_document',
        hasProductDocuments: true,
        hasQuotationDocuments: false,
      }),
    ).toBeNull();
  });
});

describe('checkDocumentProcessable (_ensure_document_not_encrypted, sale_pdf_form_field.py:210-223)', () => {
  test('an encrypted or unreadable PDF is refused', () => {
    expect(checkDocumentProcessable({ isEncrypted: true })).toBe(UNPROCESSABLE_PDF_ERROR);
    expect(checkDocumentProcessable({ readFailed: true })).toBe(UNPROCESSABLE_PDF_ERROR);
    expect(checkDocumentProcessable({ isEncrypted: false })).toBeNull();
  });

  test('the message is the one test_wrong_pdf expects for an AES PDF', () => {
    // tests/test_controllers.py:9-23
    expect(
      "It seems that we're not able to process this pdf inside a quotation. It is either encrypted, or encoded in a format we do not support.",
    ).toBe(UNPROCESSABLE_PDF_ERROR);
  });
});

describe('checkQuotationDocumentPdf (_check_pdf_validity, quotation_document.py:62-72)', () => {
  test('no content is valid', () => {
    expect(checkQuotationDocumentPdf({ hasRaw: false, mimetype: 'text/plain' })).toBeNull();
  });

  test('content with a non-PDF mimetype is refused first', () => {
    expect(checkQuotationDocumentPdf({ hasRaw: true, mimetype: 'text/plain' })).toBe(
      NON_PDF_HEADER_FOOTER_ERROR,
    );
  });

  test('a PDF that cannot be processed is refused', () => {
    expect(
      checkQuotationDocumentPdf({ hasRaw: true, mimetype: 'application/pdf', isEncrypted: true }),
    ).toBe(UNPROCESSABLE_PDF_ERROR);
    expect(
      checkQuotationDocumentPdf({ hasRaw: true, mimetype: 'application/pdf', readFailed: true }),
    ).toBe(UNPROCESSABLE_PDF_ERROR);
  });

  test('a readable PDF is valid', () => {
    expect(checkQuotationDocumentPdf({ hasRaw: true, mimetype: 'application/pdf' })).toBeNull();
  });
});
