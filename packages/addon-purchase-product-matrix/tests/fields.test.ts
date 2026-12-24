import { describe, expect, test } from 'bun:test';

import { PURCHASE_ORDER_LINE_MATRIX_FIELDS, PURCHASE_ORDER_MATRIX_FIELDS } from '../index';

// Odoo source: odoo-old/addons/purchase_product_matrix/models/purchase.py:21-23,160-162.

describe('purchase.order matrix fields (:21-23)', () => {
  test('the three technical fields are non-stored and grid_update defaults to false', () => {
    expect(PURCHASE_ORDER_MATRIX_FIELDS.map((field) => field.name)).toEqual([
      'grid_product_tmpl_id',
      'grid_update',
      'grid',
    ]);
    expect(PURCHASE_ORDER_MATRIX_FIELDS.every((field) => field.stored)).toBe(false);
    expect(
      PURCHASE_ORDER_MATRIX_FIELDS.find((field) => field.name === 'grid_update')?.defaultValue,
    ).toBe(false);
  });
});

describe('purchase.order.line matrix fields (:160-162)', () => {
  test('the related fields and their paths', () => {
    expect(PURCHASE_ORDER_LINE_MATRIX_FIELDS.map((field) => field.name)).toEqual([
      'product_template_id',
      'is_configurable_product',
      'product_template_attribute_value_ids',
    ]);
    expect(PURCHASE_ORDER_LINE_MATRIX_FIELDS.map((field) => field.related)).toEqual([
      'product_id.product_tmpl_id',
      'product_template_id.has_configurable_attributes',
      'product_id.product_template_attribute_value_ids',
    ]);
  });

  test('the related fields are non-stored', () => {
    expect(PURCHASE_ORDER_LINE_MATRIX_FIELDS.every((field) => !field.stored)).toBe(true);
  });

  test('the product template domain and the read-only m2m', () => {
    const [template, configurable, attributeValues] = PURCHASE_ORDER_LINE_MATRIX_FIELDS;
    expect(template?.domain).toEqual([['purchase_ok', '=', true]]);
    expect(configurable?.readonly).toBeUndefined();
    expect(attributeValues?.readonly).toBe(true);
  });
});
