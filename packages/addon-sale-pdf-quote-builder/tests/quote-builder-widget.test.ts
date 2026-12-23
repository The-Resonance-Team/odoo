// Odoo 20 source:
// odoo-old/addons/sale_pdf_quote_builder/static/src/js/custom_content_kanban_like_widget/
// custom_content_kanban_like_widget.js:52-88 and
// tests/test_pdf_quote_builder.py:355-363.
import { describe, expect, test } from 'bun:test';

import { buildCustomizablePdfFormFieldsJson, type QuoteBuilderState } from '../index';

const state: QuoteBuilderState = {
  headers: {
    files: [
      {
        id: 1n,
        name: 'Header',
        isSelected: true,
        customFormFields: [{ name: 'custom_1', value: 'A' }],
      },
      { id: 2n, name: 'Unselected header', isSelected: false, customFormFields: [] },
    ],
  },
  lines: [
    {
      id: 3n,
      files: [
        {
          id: 5n,
          name: 'Product Document',
          isSelected: true,
          customFormFields: [{ name: 'custom_1', value: 'Test' }],
        },
        { id: 6n, name: 'Unselected document', isSelected: false, customFormFields: [] },
      ],
    },
  ],
  footers: {
    files: [{ id: 4n, name: 'Footer', isSelected: true, customFormFields: [] }],
  },
};

describe('buildCustomizablePdfFormFieldsJson (updateJson, custom_content_kanban_like_widget.js:52-88)', () => {
  test('only selected documents are stored, nested by line', () => {
    expect(buildCustomizablePdfFormFieldsJson(state)).toEqual({
      header: { '1': { document_name: 'Header', custom_form_fields: { custom_1: 'A' } } },
      line: {
        '3': {
          '5': {
            document_name: 'Product Document',
            custom_form_fields: { custom_1: 'Test' },
          },
        },
      },
      footer: { '4': { document_name: 'Footer', custom_form_fields: {} } },
    });
  });

  test('the widget stores it as JSON with string ids', () => {
    // test_custom_content_kanban_like reads line[sol.id][doc.id].custom_form_fields.custom_1
    const parsed = JSON.parse(JSON.stringify(buildCustomizablePdfFormFieldsJson(state))) as {
      line: Record<string, Record<string, { custom_form_fields: Record<string, string> }>>;
    };
    expect(parsed.line['3']?.['5']?.custom_form_fields.custom_1).toBe('Test');
  });

  test('an empty state stores empty groups', () => {
    expect(
      buildCustomizablePdfFormFieldsJson({
        headers: { files: [] },
        lines: [],
        footers: { files: [] },
      }),
    ).toEqual({ header: {}, line: {}, footer: {} });
  });
});
