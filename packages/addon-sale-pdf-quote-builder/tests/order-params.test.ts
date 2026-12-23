// Odoo 20 source: odoo-old/addons/sale_pdf_quote_builder/models/sale_order.py:87-182,
// ir_actions_report.py:211-232 and tests/test_pdf_quote_builder.py:157-165.
import { describe, expect, test } from 'bun:test';

import {
  buildIncludedPdfParams,
  getCustomFormFieldValue,
  parseCustomizablePdfFormFields,
  type CustomizablePdfMapping,
  type PdfDocumentRef,
} from '../index';

const mapping: CustomizablePdfMapping = {
  header: { '5': { custom_form_fields: { amount_total: 'header value' } } },
  footer: { '5': { custom_form_fields: { amount_total: 'footer value' } } },
  line: { '3': { '5': { custom_form_fields: { amount_total: 'line value' } } } },
};

describe('parseCustomizablePdfFormFields (get_update_included_pdf_params, sale_order.py:95-97)', () => {
  test('an empty or false field is an empty mapping', () => {
    expect(parseCustomizablePdfFormFields(null)).toEqual({});
    expect(parseCustomizablePdfFormFields('')).toEqual({});
  });

  test('a JSON field is decoded', () => {
    expect(parseCustomizablePdfFormFields('{"header": {"1": {"document_name": "H"}}}')).toEqual({
      header: { '1': { document_name: 'H' } },
    });
  });
});

describe('getCustomFormFieldValue (_get_custom_value_from_order, ir_actions_report.py:211-232)', () => {
  test('a line mapping is read before the document type', () => {
    expect(
      getCustomFormFieldValue({
        existingMapping: mapping,
        formFieldName: 'amount_total',
        documentId: 5n,
        documentType: 'header',
        orderLineId: 3n,
      }),
    ).toBe('line value');
  });

  test('header and footer mappings are separate', () => {
    expect(
      getCustomFormFieldValue({
        existingMapping: mapping,
        formFieldName: 'amount_total',
        documentId: 5n,
        documentType: 'header',
      }),
    ).toBe('header value');
    expect(
      getCustomFormFieldValue({
        existingMapping: mapping,
        formFieldName: 'amount_total',
        documentId: 5n,
        documentType: 'footer',
      }),
    ).toBe('footer value');
  });

  test('a missing document or field is an empty string', () => {
    expect(
      getCustomFormFieldValue({
        existingMapping: mapping,
        formFieldName: 'unknown',
        documentId: 5n,
        documentType: 'header',
      }),
    ).toBe('');
    expect(
      getCustomFormFieldValue({
        existingMapping: mapping,
        formFieldName: 'amount_total',
        documentId: 9n,
        documentType: 'header',
      }),
    ).toBe('');
  });
});

const header: PdfDocumentRef = {
  id: 1n,
  name: 'Header.pdf',
  documentType: 'header',
  customFormFieldNames: ['custom_1'],
};
const footer: PdfDocumentRef = {
  id: 2n,
  name: 'Footer.pdf',
  documentType: 'footer',
  customFormFieldNames: [],
};
const productDocument: PdfDocumentRef = {
  id: 5n,
  name: 'Product Document.pdf',
  customFormFieldNames: ['custom_1'],
};

describe('buildIncludedPdfParams (get_update_included_pdf_params, sale_order.py:87-182)', () => {
  test('headers, lines and footers carry selection and custom values', () => {
    // test_product_document_dialog_params_access / test_custom_content_kanban_like
    const params = buildIncludedPdfParams({
      availableQuotationDocuments: [header],
      selectedQuotationDocuments: [header],
      orderLines: [
        {
          id: 3n,
          label: 'My product\nwith a second line',
          availableDocuments: [productDocument],
          selectedDocumentIds: [5n],
        },
        { id: 4n, label: 'No documents', availableDocuments: [], selectedDocumentIds: [] },
      ],
      existingMapping: {
        header: { '1': { custom_form_fields: { custom_1: 'Header value' } } },
        line: { '3': { '5': { custom_form_fields: { custom_1: 'Line value' } } } },
      },
    });
    expect(params.headers).toEqual({
      name: 'Header',
      files: [
        {
          id: 1n,
          name: 'Header.pdf',
          is_selected: true,
          custom_form_fields: [{ name: 'custom_1', value: 'Header value' }],
        },
      ],
    });
    expect(params.lines).toEqual([
      {
        name: 'My product',
        id: 3n,
        files: [
          {
            id: 5n,
            name: 'Product Document',
            is_selected: true,
            custom_form_fields: [{ name: 'custom_1', value: 'Line value' }],
          },
        ],
      },
    ]);
    expect(params.footers).toEqual({ name: 'Footer', files: [] });
  });

  test('a selected document outside the available set is merged in once', () => {
    const params = buildIncludedPdfParams({
      availableQuotationDocuments: [header],
      selectedQuotationDocuments: [header, footer],
      orderLines: [],
      existingMapping: {},
    });
    expect(params.headers.files.map((file) => file.id)).toEqual([1n]);
    expect(params.footers.files.map((file) => file.id)).toEqual([2n]);
    expect(params.footers.files[0]?.is_selected).toBe(true);
  });

  test('available but unselected documents are listed as not selected', () => {
    const params = buildIncludedPdfParams({
      availableQuotationDocuments: [header, footer],
      selectedQuotationDocuments: [],
      orderLines: [],
      existingMapping: {},
    });
    expect(params.headers.files[0]?.is_selected).toBe(false);
    expect(params.footers.files[0]?.is_selected).toBe(false);
  });

  test('the group labels default to English and can be overridden', () => {
    const defaults = buildIncludedPdfParams({
      availableQuotationDocuments: [],
      selectedQuotationDocuments: [],
      orderLines: [],
      existingMapping: {},
    });
    expect(defaults.headers.name).toBe('Header');
    expect(defaults.footers.name).toBe('Footer');
    const translated = buildIncludedPdfParams({
      availableQuotationDocuments: [],
      selectedQuotationDocuments: [],
      orderLines: [],
      existingMapping: {},
      headerLabel: 'En-tete',
      footerLabel: 'Pied',
    });
    expect(translated.headers.name).toBe('En-tete');
    expect(translated.footers.name).toBe('Pied');
  });
});
