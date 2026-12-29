// Odoo 20 source: odoo-old/addons/pos_sale_stock/models/sale_order.py.
import { describe, expect, test } from 'bun:test';

import { computeSaleOrderPosDataFields } from '../index';

describe('computeSaleOrderPosDataFields (sale.order._load_pos_data_fields, sale_order.py:9-11)', () => {
  test('picking_ids is appended after the dependency fields', () => {
    expect(computeSaleOrderPosDataFields(['name', 'state'])).toEqual([
      'name',
      'state',
      'picking_ids',
    ]);
  });

  test('the input list is not mutated', () => {
    const fields = ['name'];
    computeSaleOrderPosDataFields(fields);
    expect(fields).toEqual(['name']);
  });
});
