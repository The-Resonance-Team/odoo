import { describe, expect, test } from 'bun:test';

import { receiptConditions, showReceiptOrderName } from '@odoo/addon-l10n-co-pos';

// Source: l10n_co_pos/receipt/pos_order_receipt.py:9-12,
// receipt/pos_order_receipt.xml:6-8 and
// static/src/app/utils/printer/generate_printer_data.js:8-12
// (Odoo 20 @ 67611077d3ee).
describe('receiptConditions', () => {
  test('adds code_co true for a Colombian company', () => {
    expect(receiptConditions({ basic_receipt: false }, 'CO')).toEqual({
      basic_receipt: false,
      code_co: true,
    });
  });

  test('adds code_co false for another company country', () => {
    expect(receiptConditions({ basic_receipt: false }, 'MX').code_co).toBe(false);
  });

  test('overwrites a previous code_co and keeps the other conditions', () => {
    expect(receiptConditions({ code_co: true, display_vat: true }, 'MX')).toEqual({
      code_co: false,
      display_vat: true,
    });
  });

  test('treats a missing country as not Colombia', () => {
    expect(receiptConditions({}, null)).toEqual({ code_co: false });
  });

  test('returns a shallow copy and never mutates the input', () => {
    const input = { display_vat: true };
    const conditions = receiptConditions(input, 'CO');
    expect(conditions).not.toBe(input);
    expect(input).toEqual({ display_vat: true });
  });
});

describe('showReceiptOrderName', () => {
  test('prints the name of a named Colombian order', () => {
    expect(showReceiptOrderName('Order 0001', { code_co: true })).toBe(true);
  });

  test('prints nothing without code_co, as conditions.get is undefined', () => {
    expect(showReceiptOrderName('Order 0001', {})).toBe(false);
    expect(showReceiptOrderName('Order 0001', { code_co: false })).toBe(false);
  });

  test('prints nothing for a nameless order even in Colombia', () => {
    expect(showReceiptOrderName('', { code_co: true })).toBe(false);
    expect(showReceiptOrderName(null, { code_co: true })).toBe(false);
    expect(showReceiptOrderName(undefined, { code_co: true })).toBe(false);
  });
});
