import { describe, expect, test } from 'bun:test';

import {
  applyExpenseAnalyticLineCategory,
  buildExpenseOrderMapping,
  determineExpenseSaleOrderMapping,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_sale_expense/models/account_move_line.py
// and its pure callee sale_expense/models/account_move_line.py:22-26.
// Odoo case: tests/test_project_sale_expense.py::test_aal_category_expense
// asserts the generated analytic line has category 'expense'.

describe('_get_so_mapping_from_expense (sale_expense/models/account_move_line.py:22-26)', () => {
  test('only move lines with an expense_id are mapped', () => {
    expect(
      buildExpenseOrderMapping([
        { id: 1n, expenseId: 11n, saleOrderId: 100n },
        { id: 2n, expenseId: null, saleOrderId: 100n },
        { id: 3n, expenseId: 12n, saleOrderId: null },
      ]),
    ).toEqual({ '1': 100n, '3': null });
  });

  test('an empty line set produces an empty mapping', () => {
    expect(buildExpenseOrderMapping([])).toEqual({});
  });
});

describe('_sale_determine_order (account_move_line.py:9-17)', () => {
  test('expense matches override project matches', () => {
    expect(
      determineExpenseSaleOrderMapping({ '1': 10n, '2': 20n }, { '2': 200n, '3': null }),
    ).toEqual({ '1': 10n, '2': 200n, '3': null });
  });

  test('an empty expense mapping leaves the project mapping unchanged', () => {
    expect(determineExpenseSaleOrderMapping({ '1': 10n }, {})).toEqual({
      '1': 10n,
    });
  });
});

describe('_prepare_analytic_distribution_line (account_move_line.py:19-23)', () => {
  test('a move line from an expense sets category expense', () => {
    expect(
      applyExpenseAnalyticLineCategory({ name: 'Hotel', category: 'vendor_bill' }, true),
    ).toEqual({ name: 'Hotel', category: 'expense' });
  });

  test('a move line not from an expense keeps the base category', () => {
    expect(
      applyExpenseAnalyticLineCategory({ name: 'Hotel', category: 'vendor_bill' }, false),
    ).toEqual({ name: 'Hotel', category: 'vendor_bill' });
    expect(applyExpenseAnalyticLineCategory({ name: 'Hotel' }, false)).toEqual({
      name: 'Hotel',
    });
  });

  test('the input values are not mutated', () => {
    const values = { name: 'Hotel', category: 'vendor_bill' };
    applyExpenseAnalyticLineCategory(values, true);
    expect(values.category).toBe('vendor_bill');
  });
});
