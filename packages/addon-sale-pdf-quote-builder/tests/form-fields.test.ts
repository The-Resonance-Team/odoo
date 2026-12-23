// Odoo 20 source: odoo-old/addons/sale_pdf_quote_builder/models/sale_pdf_form_field.py:137-200, 225-250.
import { describe, expect, test } from 'bun:test';

import {
  BASIC_MAPPED_FORM_FIELDS,
  FORM_FIELD_DOCUMENT_TYPE_SELECTION,
  FORM_FIELD_ORDER,
  FORM_FIELD_UNIQUE_CONSTRAINT,
  planBasicMappedFormFields,
  planFormFieldSync,
} from '../index';

describe('BASIC_MAPPED_FORM_FIELDS (_add_basic_mapped_form_fields, sale_pdf_form_field.py:139-187)', () => {
  test('the quotation fields map to sale.order paths', () => {
    const quotation = BASIC_MAPPED_FORM_FIELDS.quotation_document;
    expect(quotation).toHaveLength(10);
    expect(quotation[0]).toEqual({ name: 'amount_total', path: 'amount_total' });
    expect(quotation).toContainEqual({ name: 'partner_id__name', path: 'partner_id.name' });
    expect(quotation).toContainEqual({ name: 'user_id__email', path: 'user_id.login' });
  });

  test('the product document fields map to sale.order.line paths', () => {
    const product = BASIC_MAPPED_FORM_FIELDS.product_document;
    expect(product).toHaveLength(17);
    expect(product).toContainEqual({ name: 'user_id__name', path: 'salesman_id.name' });
    expect(product).toContainEqual({ name: 'tax_incl_price', path: 'price_total' });
    expect(product).toContainEqual({ name: 'description', path: 'name' });
  });
});

describe('planBasicMappedFormFields (_add_basic_mapped_form_fields, sale_pdf_form_field.py:188-200)', () => {
  test('with no existing field every mapped field is created', () => {
    const plan = planBasicMappedFormFields([]);
    expect(plan).toHaveLength(27);
    expect(plan[0]).toEqual({
      name: 'amount_total',
      documentType: 'quotation_document',
      path: 'amount_total',
    });
    expect(plan[10]).toEqual({
      name: 'amount_total',
      documentType: 'product_document',
      path: 'order_id.amount_total',
    });
  });

  test('an existing name is skipped only for its document type', () => {
    const plan = planBasicMappedFormFields([{ documentType: 'quotation_document', name: 'name' }]);
    expect(plan).toHaveLength(26);
    expect(
      plan.some((field) => field.documentType === 'quotation_document' && field.name === 'name'),
    ).toBe(false);
    expect(
      plan.some((field) => field.documentType === 'product_document' && field.name === 'name'),
    ).toBe(true);
  });

  test('an unrelated existing field does not suppress the mapped fields', () => {
    const plan = planBasicMappedFormFields([
      { documentType: 'product_document', name: 'not_mapped' },
    ]);
    expect(plan).toHaveLength(27);
  });
});

describe('planFormFieldSync (_create_or_update_form_fields_on_pdf_records, sale_pdf_form_field.py:225-250)', () => {
  test('existing names link, new names create once and then link', () => {
    const plan = planFormFieldSync(
      ['a'],
      [
        ['a', 'b', 'b'],
        ['b', 'c'],
      ],
    );
    expect(plan.createdNames).toEqual(['b', 'c']);
    expect(plan.assignments).toEqual([
      {
        documentIndex: 0,
        commands: [
          { command: 'link', name: 'a' },
          { command: 'create', name: 'b' },
        ],
      },
      {
        documentIndex: 1,
        commands: [
          { command: 'link', name: 'b' },
          { command: 'create', name: 'c' },
        ],
      },
    ]);
  });

  test('a repeated name inside one document is kept once', () => {
    const plan = planFormFieldSync([], [['x', 'x']]);
    expect(plan.assignments[0]?.commands).toEqual([{ command: 'create', name: 'x' }]);
    expect(plan.createdNames).toEqual(['x']);
  });
});

describe('sale.pdf.form.field interface values', () => {
  test('the selection, order and unique constraint', () => {
    expect(FORM_FIELD_DOCUMENT_TYPE_SELECTION).toEqual([
      { value: 'quotation_document', label: 'Header/Footer' },
      { value: 'product_document', label: 'Product Document' },
    ]);
    expect(FORM_FIELD_ORDER).toBe('name');
    expect(FORM_FIELD_UNIQUE_CONSTRAINT).toEqual({
      fields: ['name', 'document_type'],
      message: 'Form field name must be unique for a given document type.',
    });
  });
});
