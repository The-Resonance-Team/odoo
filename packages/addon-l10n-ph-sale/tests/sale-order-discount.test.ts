import { describe, expect, test } from 'bun:test';

import { discountableOrderLines } from '@odoo/addon-l10n-ph-sale';

/**
 * Mirrors l10n_ph_sale/tests/test_discount_privilege_wizard.py
 * (test_sale_discounts_skip_privileged_lines) and
 * wizard/sale_order_discount.py:9-13.
 */

describe('discountableOrderLines (sale_order_discount.py:9-13)', () => {
  test('privileged lines are excluded, others keep their order', () => {
    const lines = [
      { id: 1, hasDiscountPrivilege: true },
      { id: 2, hasDiscountPrivilege: false },
      { id: 3, hasDiscountPrivilege: true },
      { id: 4, hasDiscountPrivilege: false },
    ];
    expect(discountableOrderLines(lines).map((line) => line.id)).toEqual([2, 4]);
  });

  test('the input list is not mutated', () => {
    const lines = [{ id: 1, hasDiscountPrivilege: true }];
    discountableOrderLines(lines);
    expect(lines).toEqual([{ id: 1, hasDiscountPrivilege: true }]);
  });

  test('no privileged lines keeps every line', () => {
    const lines = [{ id: 1, hasDiscountPrivilege: false }];
    expect(discountableOrderLines(lines)).toEqual(lines);
  });

  test('an empty list stays empty', () => {
    expect(discountableOrderLines([])).toEqual([]);
  });
});
