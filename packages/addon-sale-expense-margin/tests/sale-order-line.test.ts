// Odoo 20 source: odoo-old/addons/sale_expense_margin/models/sale_order_line.py
// _compute_purchase_price (:11-19). Odoo case:
// addons/sale_expense_margin/tests/test_so_expense_purchase_price.py
// test_expense_reinvoice_purchase_price expects purchase prices
// [86.96, 100.0, 869.5666667, 1000.0] for the four reinvoiced expense lines
// and 1000.0 for the original sale line.
import { describe, expect, test } from 'bun:test';

import {
  computeExpensePurchasePrice,
  computeExpenseUnitCost,
  partitionExpenseLines,
} from '../index';

const eur = 1n;
const usd = 2n;

describe('computeExpenseUnitCost (:16)', () => {
  test('untaxed expense amount divided by the expense quantity', () => {
    expect(
      computeExpenseUnitCost({ untaxedAmountCurrency: 5000, quantity: 5, currencyId: eur }),
    ).toBe(1000);
  });

  test('zero or missing quantity behaves as 1.0 (Python or 1.0)', () => {
    expect(
      computeExpenseUnitCost({ untaxedAmountCurrency: 100, quantity: 0, currencyId: eur }),
    ).toBe(100);
    expect(
      computeExpenseUnitCost({ untaxedAmountCurrency: 100, quantity: null, currencyId: eur }),
    ).toBe(100);
  });

  test('NaN is truthy in Python, so it propagates', () => {
    expect(
      Number.isNaN(
        computeExpenseUnitCost({ untaxedAmountCurrency: 100, quantity: NaN, currencyId: eur }),
      ),
    ).toBe(true);
  });
});

describe('computeExpensePurchasePrice (:15-17)', () => {
  test('the four expense lines of test_expense_reinvoice_purchase_price', () => {
    // untaxed_amount_currency after the 15% purchase tax (or no tax) on the
    // expense's total_amount_currency; tax computation is a caller input.
    const expenses = [
      { untaxedAmountCurrency: 86.96, quantity: 1, currencyId: eur },
      { untaxedAmountCurrency: 100, quantity: 1, currencyId: eur },
      { untaxedAmountCurrency: 2608.7, quantity: 3, currencyId: eur },
      { untaxedAmountCurrency: 5000, quantity: 5, currencyId: eur },
    ];
    const expected = [86.96, 100.0, 869.5666667, 1000.0];
    expenses.forEach((expense, index) => {
      expect(computeExpensePurchasePrice(expense)).toBeCloseTo(expected[index]!, 6);
    });
  });

  test('the converted unit cost is passed to _convert_to_sol_currency with the expense currency', () => {
    const converted = computeExpensePurchasePrice(
      { untaxedAmountCurrency: 2608.7, quantity: 3, currencyId: usd },
      {
        convertToSolCurrency: (amount, currencyId) => (currencyId === usd ? amount * 0.5 : amount),
      },
    );
    expect(converted).toBeCloseTo(869.5666667 / 2, 6);
  });
});

describe("partitionExpenseLines (filtered('expense_id'), :13 and :19)", () => {
  test('only expense-backed lines get their cost from the expense; the rest go to super', () => {
    const lines = [
      { id: 1, expenseId: null, standardPrice: 1000 },
      { id: 2, expenseId: 10n, standardPrice: 0 },
      { id: 3, expenseId: 11n, standardPrice: 0 },
      { id: 4, expenseId: null, standardPrice: 50 },
    ];
    const { expenseLines, otherLines } = partitionExpenseLines(lines);
    expect(expenseLines.map((line) => line.id)).toEqual([2, 3]);
    expect(otherLines.map((line) => line.id)).toEqual([1, 4]);
  });
});
