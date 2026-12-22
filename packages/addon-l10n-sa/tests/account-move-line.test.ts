import { describe, expect, test } from 'bun:test';

import { getDiscountAmount } from '@odoo/addon-l10n-sa';

// The two vectors of odoo-old/addons/l10n_sa/tests/test_account_move.py
// (test_get_discount_amount_with_partial_discount and _full_discount), Odoo 20
// @ 67611077d3ee.
describe('_get_discount_amount (account_move_line.py:7-11)', () => {
  test('partial discount: price * quantity - subtotal', () => {
    expect(getDiscountAmount({ quantity: 2, priceUnit: 100, priceSubtotal: 180 })).toBe(20);
  });

  test('full discount', () => {
    expect(getDiscountAmount({ quantity: 3, priceUnit: 50, priceSubtotal: 0 })).toBe(150);
  });

  test('no quantity yields zero', () => {
    expect(getDiscountAmount({ quantity: 0, priceUnit: 100, priceSubtotal: 0 })).toBe(0);
  });
});
