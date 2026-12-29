// Odoo 20 source: odoo-old/addons/sale_expense_margin/models/account_move_line.py
// _sale_prepare_sale_line_values (:10-14) extends sale's base sale line values
// with the expense id when the move line comes from an expense.
import { describe, expect, test } from 'bun:test';

import { prepareExpenseSaleLineValues } from '../index';

const baseValues = {
  name: 'expense_1',
  price_unit: 86.96,
  product_id: 7n,
  is_expense: true,
};

describe('prepareExpenseSaleLineValues (_sale_prepare_sale_line_values, :10-14)', () => {
  test('an expense move line adds its expense id to super values', () => {
    expect(prepareExpenseSaleLineValues(baseValues, 42n)).toEqual({
      ...baseValues,
      expenseId: 42n,
    });
  });

  test('a non-expense move line leaves super values unchanged', () => {
    expect(prepareExpenseSaleLineValues(baseValues, null)).toEqual(baseValues);
    expect('expenseId' in prepareExpenseSaleLineValues(baseValues, null)).toBe(false);
  });

  test('the input values are not mutated', () => {
    prepareExpenseSaleLineValues(baseValues, 42n);
    expect('expenseId' in baseValues).toBe(false);
  });
});
