import { expect, test } from 'bun:test';
import {
  LINE_FIELDS,
  ORDER_FIELDS_BEFORE_17_4,
  ORDER_FIELDS_FROM_17_4,
  orderFieldsFor,
} from '../index';

test("the hashed order fields are Odoo's lists", () => {
  expect(ORDER_FIELDS_BEFORE_17_4).toEqual([
    'date_order',
    'user_id',
    'lines',
    'payment_ids',
    'pricelist_id',
    'session_id',
    'pos_reference',
    'sale_journal',
    'fiscal_position_id',
    'partner_id',
  ]);
  expect(ORDER_FIELDS_FROM_17_4).toEqual([
    'date_order',
    'user_id',
    'lines',
    'payment_ids',
    'pricelist_id',
    'session_id',
    'pos_reference',
    'sale_journal',
    'fiscal_position_id',
    'pos_version',
  ]);
  expect(LINE_FIELDS).toEqual([
    'notice',
    'product_id',
    'qty',
    'price_unit',
    'discount',
    'tax_ids',
    'tax_ids_after_fiscal_position',
  ]);
});

test('orderFieldsFor follows pos_version truthiness', () => {
  expect(orderFieldsFor('18.0.1.0')).toEqual(ORDER_FIELDS_FROM_17_4);
  expect(orderFieldsFor('')).toEqual(ORDER_FIELDS_BEFORE_17_4);
  expect(orderFieldsFor(false)).toEqual(ORDER_FIELDS_BEFORE_17_4);
  expect(orderFieldsFor(null)).toEqual(ORDER_FIELDS_BEFORE_17_4);
  expect(orderFieldsFor(undefined)).toEqual(ORDER_FIELDS_BEFORE_17_4);
});
