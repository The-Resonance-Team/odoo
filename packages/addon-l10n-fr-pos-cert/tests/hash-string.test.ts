import { expect, test } from 'bun:test';
import {
  computeOrderHash,
  orderHashValues,
  orderStringToHash,
  type HashOrderInput,
} from '../index';

const vector: HashOrderInput = {
  id: 1,
  posVersion: '18.0.1.0',
  values: {
    date_order: '2024-02-29 23:59:59',
    user_id: 7,
    lines: [11, 12],
    payment_ids: [],
    pricelist_id: false,
    session_id: 2,
    pos_reference: 'Order 00001-001-0001',
    sale_journal: 3,
    fiscal_position_id: false,
    pos_version: '18.0.1.0',
  },
  lines: [
    {
      id: 11,
      values: {
        notice: false,
        product_id: 5,
        qty: 1,
        price_unit: 100,
        discount: 0,
        tax_ids: [1, 2],
        tax_ids_after_fiscal_position: [1],
      },
    },
    {
      id: 12,
      values: {
        notice: 'Special',
        product_id: 6,
        qty: 2.5,
        price_unit: 4.2,
        discount: 10,
        tax_ids: [],
        tax_ids_after_fiscal_position: [],
      },
    },
  ],
  sortedRelationalIds: {
    'pos.order.line': [12, 11],
    'pos.payment': [],
    'res.users': [7],
    'product.pricelist': [],
    'pos.session': [2],
    'account.journal': [3],
    'account.fiscal.position': [],
    'product.product': [6, 5],
    'account.tax': [2, 1],
  },
};

const expected =
  '{"date_order":"2024-02-29 23:59:59","fiscal_position_id":"False","line_11_discount":"0.0",' +
  '"line_11_notice":"False","line_11_price_unit":"100.0","line_11_product_id":"5","line_11_qty":"1.0",' +
  '"line_11_tax_ids":"[2, 1]","line_11_tax_ids_after_fiscal_position":"[1]","line_12_discount":"10.0",' +
  '"line_12_notice":"Special","line_12_price_unit":"4.2","line_12_product_id":"6","line_12_qty":"2.5",' +
  '"line_12_tax_ids":"[]","line_12_tax_ids_after_fiscal_position":"[]","lines":"[12, 11]",' +
  '"payment_ids":"[]","pos_reference":"Order 00001-001-0001","pos_version":"18.0.1.0",' +
  '"pricelist_id":"False","sale_journal":"3","session_id":"2","user_id":"7"}';

test('17.4+ order serializes every field with Python str values', () => {
  expect(orderStringToHash(vector)).toBe(expected);
});

test('the hash is SHA-256 of the canonical string', () => {
  expect(computeOrderHash('', expected)).toBe(
    'b00dda4a5a6502684cda79acbfa67d59280ece764e8f36a8e7c211ee4805036f',
  );
});

test('spot-check the individual values', () => {
  const values = orderHashValues(vector);
  expect(values.lines).toBe('[12, 11]');
  expect(values.payment_ids).toBe('[]');
  expect(values.pricelist_id).toBe('False');
  expect(values.line_11_qty).toBe('1.0');
  expect(values.line_11_tax_ids).toBe('[2, 1]');
});

test('a missing sorted-id map behaves like Odoo .get(model, [])', () => {
  const values = orderHashValues({ ...vector, sortedRelationalIds: undefined });
  expect(values.lines).toBe('[]');
  expect(values.line_11_tax_ids).toBe('[]');
  expect(values.line_11_tax_ids_after_fiscal_position).toBe('[]');
});

test('pre-17.4 orders hash partner_id instead of pos_version', () => {
  const legacyInput: HashOrderInput = {
    id: 2,
    posVersion: false,
    values: {
      date_order: '2024-01-02 03:04:05',
      user_id: false,
      lines: [21],
      payment_ids: [31],
      pricelist_id: false,
      session_id: 4,
      pos_reference: 'Café 😀',
      sale_journal: false,
      fiscal_position_id: false,
      partner_id: 9,
    },
    lines: [
      {
        id: 21,
        values: {
          notice: false,
          product_id: false,
          qty: 2,
          price_unit: 3.5,
          discount: false,
          tax_ids: [],
          tax_ids_after_fiscal_position: [],
        },
      },
    ],
    sortedRelationalIds: { 'pos.order.line': [21], 'pos.payment': [31], 'account.tax': [] },
  };
  const values = orderHashValues(legacyInput);
  expect(values.partner_id).toBe('9');
  expect('pos_version' in values).toBe(false);
  expect(values.user_id).toBe('False');
  expect(values.payment_ids).toBe('[31]');
  expect(orderStringToHash(legacyInput)).toContain('"pos_reference":"Caf\\u00e9 \\ud83d\\ude00"');
});
