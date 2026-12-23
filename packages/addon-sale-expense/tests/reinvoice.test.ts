import { describe, expect, test } from 'bun:test';

import {
  canReinvoiceExpense,
  determineOrder,
  getReinvoiceBatchPlan,
  getSoMappingFromExpense,
  prepareSaleLineValues,
} from '@odoo/addon-sale-expense';

// Odoo 20 source: odoo-old/addons/sale_expense/models/account_move_line.py
// (pinned 67611077d3ee): _sale_can_be_reinvoice :9-20,
// _get_so_mapping_from_expense :22-26, _sale_determine_order :28-33,
// _sale_prepare_sale_line_values :35-49, _sale_create_reinvoice_sale_line
// :51-58. Odoo cases: addons/sale_expense/tests/test_reinvoice.py:185-201
// (case 1), :339-409 (case 7), :410-451 (analytic distribution),
// :543-563 (paid by company).

const expense = {
  reinvoicePolicy: 'sales_price',
  saleOrderId: 7n,
  displayType: 'product',
};

describe('canReinvoiceExpense (_sale_can_be_reinvoice, :9-20)', () => {
  test('a cost or sales price expense with a sale order on a product line', () => {
    expect(canReinvoiceExpense(expense)).toBe(true);
    expect(canReinvoiceExpense({ ...expense, reinvoicePolicy: 'cost' })).toBe(true);
  });

  test('no sale order blocks the reinvoice', () => {
    expect(canReinvoiceExpense({ ...expense, saleOrderId: null })).toBe(false);
  });

  test('a non-product display line blocks the reinvoice', () => {
    expect(canReinvoiceExpense({ ...expense, displayType: 'line_section' })).toBe(false);
  });

  test('a no policy blocks the reinvoice', () => {
    expect(canReinvoiceExpense({ ...expense, reinvoicePolicy: 'no' })).toBe(false);
    expect(canReinvoiceExpense({ ...expense, reinvoicePolicy: null })).toBe(false);
  });

  test('without an expense the sale method decides (not ported here)', () => {
    expect(canReinvoiceExpense(null)).toBe(false);
  });
});

describe('getSoMappingFromExpense (_get_so_mapping_from_expense, :22-26)', () => {
  test('every expense-backed line maps to its sale order, null included', () => {
    const mapping = getSoMappingFromExpense([
      { id: 1n, expense: { saleOrderId: 5n } },
      { id: 2n, expense: { saleOrderId: null } },
      { id: 3n, expense: null },
    ]);
    expect([...mapping]).toEqual([
      [1n, 5n],
      [2n, null],
    ]);
  });
});

describe('determineOrder (_sale_determine_order, :28-33)', () => {
  test('the expense mapping overrides the invoice mapping', () => {
    const invoice = new Map<bigint, bigint | null>([
      [1n, 9n],
      [3n, 8n],
    ]);
    const mapping = determineOrder(invoice, [
      { id: 1n, expense: { saleOrderId: 5n } },
      { id: 2n, expense: { saleOrderId: null } },
    ]);
    expect([...mapping]).toEqual([
      [1n, 5n],
      [3n, 8n],
      [2n, null],
    ]);
  });

  test('without expense lines the invoice mapping is kept', () => {
    const invoice = new Map<bigint, bigint | null>([[1n, 9n]]);
    expect([...determineOrder(invoice, [{ id: 1n, expense: null }])]).toEqual([[1n, 9n]]);
  });
});

const expenseLine = {
  id: 9n,
  name: 'expense_1 invoicing=order, expense=sales_price',
  analyticDistribution: { '5': 100 },
  reinvoicePolicy: 'sales_price',
  standardPrice: 12.5,
  quantity: 2,
};

describe('prepareSaleLineValues (_sale_prepare_sale_line_values, :35-49)', () => {
  // test_reinvoice.py:185-201: each expense line carries its own expense and
  // quantities; :410-451: the analytic distribution is copied.
  test('an expense line carries its name, expense command and distribution', () => {
    expect(prepareSaleLineValues({ baseValues: { orderId: 1n }, expense: expenseLine })).toEqual({
      orderId: 1n,
      name: expenseLine.name,
      expenseIds: [{ operation: 'set', ids: [9n] }],
      analyticDistribution: { '5': 100 },
      productUomQty: 2,
    });
  });

  test('a sales price expense with a zero standard price keeps the base quantity', () => {
    const values = prepareSaleLineValues({
      baseValues: { productUomQty: 1 },
      expense: { ...expenseLine, standardPrice: 0 },
    });
    expect(values.productUomQty).toBe(1);
  });

  // test_reinvoice.py:543-563: a cost expense of 5 units stays on quantity 1.
  test('a cost expense does not force its quantity', () => {
    const values = prepareSaleLineValues({
      baseValues: { productUomQty: 1 },
      expense: { ...expenseLine, reinvoicePolicy: 'cost', quantity: 5 },
    });
    expect(values.productUomQty).toBe(1);
  });

  test('without an expense the base values are returned', () => {
    const base = { orderId: 1n, productUomQty: 3 };
    expect(prepareSaleLineValues({ baseValues: base, expense: null })).toBe(base);
  });
});

describe('getReinvoiceBatchPlan (_sale_create_reinvoice_sale_line, :51-58)', () => {
  // test_reinvoice.py:339-409 (case 7): each expense gets its own sale line.
  test('expense lines form a forced-split batch after the other lines', () => {
    expect(
      getReinvoiceBatchPlan([
        { id: 1n, hasExpense: false },
        { id: 2n, hasExpense: true },
        { id: 3n, hasExpense: false },
        { id: 4n, hasExpense: true },
      ]),
    ).toEqual([
      { moveLineIds: [1n, 3n], forceSplitLines: false },
      { moveLineIds: [2n, 4n], forceSplitLines: true },
    ]);
  });

  test('both batches exist even when one is empty', () => {
    expect(getReinvoiceBatchPlan([{ id: 1n, hasExpense: true }])).toEqual([
      { moveLineIds: [], forceSplitLines: false },
      { moveLineIds: [1n], forceSplitLines: true },
    ]);
  });
});
