// Odoo 20 source: odoo-old/addons/sale_stock_product_expiry/models/account_move.py.
// Odoo case: sale_stock_product_expiry/tests/test_account_move.py
// (test_lot_expiration) asserts _get_invoiced_lot_values() includes
// lot_expiration_date from the lot.
import { describe, expect, test } from 'bun:test';

import { extractExtraInvoicedLotValues } from '../index';

describe('extractExtraInvoicedLotValues (_extract_extra_invoiced_lot_values, account_move.py:9-13)', () => {
  test('adds lot_expiration_date to the super() values', () => {
    // test_lot_expiration (test_account_move.py): lot.expiration_date is
    // included in the invoiced lot values.
    const expirationDate = '2026-12-31 00:00:00';
    expect(
      extractExtraInvoicedLotValues({ product_name: 'Apple', lot_name: 'lot_1' }, expirationDate),
    ).toEqual({
      product_name: 'Apple',
      lot_name: 'lot_1',
      lot_expiration_date: expirationDate,
    });
  });

  test('preserves a null expiration date', () => {
    expect(extractExtraInvoicedLotValues({ lot_name: 'lot_1' }, null)).toEqual({
      lot_name: 'lot_1',
      lot_expiration_date: null,
    });
  });

  test('does not mutate the base values', () => {
    const base = { lot_name: 'lot_1' };
    const out = extractExtraInvoicedLotValues(base, '2026-01-01 00:00:00');
    expect(out).not.toBe(base);
    expect(base).toEqual({ lot_name: 'lot_1' });
  });
});
