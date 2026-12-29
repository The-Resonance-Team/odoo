// Odoo 20 source: odoo-old/addons/sale_pdf_quote_builder/models/ir_actions_report.py:160-209
// and tests/test_pdf_quote_builder.py:77-155.
import { describe, expect, test } from 'bun:test';

import { formatFieldValue, formatFieldValues, splitFieldPath } from '../index';

describe('splitFieldPath (_get_value_from_path, ir_actions_report.py:178-179)', () => {
  test('splits the last segment from the relation path', () => {
    expect(splitFieldPath('order_id.order_line.product_id.name')).toEqual({
      relationPath: ['order_id', 'order_line', 'product_id'],
      fieldName: 'name',
    });
  });

  test('a single segment has an empty relation path', () => {
    expect(splitFieldPath('amount_total')).toEqual({
      relationPath: [],
      fieldName: 'amount_total',
    });
  });
});

const displayName = (value: unknown): string => (value as { displayName: string }).displayName;

describe('formatFieldValue (_get_formatted_value, ir_actions_report.py:181-207)', () => {
  test('boolean prints Yes/No even when false', () => {
    expect(formatFieldValue(false, { fieldType: 'boolean' })).toBe('No');
    expect(formatFieldValue(true, { fieldType: 'boolean' })).toBe('Yes');
  });

  test('the translated labels can be supplied', () => {
    expect(formatFieldValue(false, { fieldType: 'boolean', noLabel: 'Non', yesLabel: 'Oui' })).toBe(
      'Non',
    );
  });

  test('a missing datetime is empty while a false integer and float are kept', () => {
    expect(formatFieldValue(false, { fieldType: 'datetime' })).toBe('');
    expect(formatFieldValue(0, { fieldType: 'integer' })).toBe('0');
    expect(formatFieldValue(0.0, { fieldType: 'float' })).toBe('0.0');
  });

  test('a float keeps its Python .0 suffix', () => {
    expect(formatFieldValue(1.0, { fieldType: 'float' })).toBe('1.0');
    expect(formatFieldValue(4.99, { fieldType: 'float' })).toBe('4.99');
  });

  test('a selection prints its described label and an empty one is empty', () => {
    const selection = { draft: 'Quotation', sale: 'Sales Order' };
    expect(formatFieldValue('draft', { fieldType: 'selection', selection })).toBe('Quotation');
    expect(formatFieldValue(false, { fieldType: 'selection', selection })).toBe('');
  });

  test('monetary is formatted even for zero', () => {
    const formatAmount = (value: number): string => `$ ${value.toFixed(2)}`;
    expect(formatFieldValue(725.0, { fieldType: 'monetary', formatAmount })).toBe('$ 725.00');
    expect(formatFieldValue(0, { fieldType: 'monetary', formatAmount })).toBe('$ 0.00');
  });

  test('date and datetime delegate to the caller formatters', () => {
    expect(
      formatFieldValue('2020-11-04', {
        fieldType: 'date',
        formatDate: (value) => `formatted:${String(value)}`,
      }),
    ).toBe('formatted:2020-11-04');
    expect(
      formatFieldValue('2121-12-21 12:21:12', {
        fieldType: 'datetime',
        formatDatetime: () => '12/21/2121 01:21:12 PM',
      }),
    ).toBe('12/21/2121 01:21:12 PM');
    expect(formatFieldValue(false, { fieldType: 'date' })).toBe('');
  });

  test('relational values join display names', () => {
    expect(
      formatFieldValue([{ displayName: 'test tax1' }, { displayName: 'test tax2' }], {
        fieldType: 'many2many',
        displayName,
      }),
    ).toBe('test tax1, test tax2');
    expect(
      formatFieldValue({ displayName: 'YourCompany' }, { fieldType: 'many2one', displayName }),
    ).toBe('YourCompany');
  });

  test('plain values fall back to str()', () => {
    expect(formatFieldValue('SO001', { fieldType: 'char' })).toBe('SO001');
    expect(formatFieldValue('', { fieldType: 'char' })).toBe('');
  });

  test('the values of several records join with a comma and space', () => {
    expect(
      formatFieldValues([{ displayName: 'SO001' }, { displayName: 'SO002' }], {
        fieldType: 'one2many',
        displayName,
      }),
    ).toBe('SO001, SO002');
  });
});
