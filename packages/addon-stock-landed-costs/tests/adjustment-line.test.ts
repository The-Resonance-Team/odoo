import { describe, expect, test } from 'bun:test';

import {
  ADJUSTMENT_LINE_DEFAULTS,
  computeAdjustmentLineName,
  computeFinalCost,
  planAccountMoveLines,
  planAccountingEntries,
  prepareAccountMoveLineValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// stock.valuation.adjustment.lines at lines 338-422.

describe('adjustment line declarations', () => {
  test('quantity, weight and volume default to 1 (:350-358)', () => {
    expect(ADJUSTMENT_LINE_DEFAULTS).toEqual({ quantity: 1, weight: 1, volume: 1 });
  });
});

describe('computeAdjustmentLineName (_compute_name, :368-373)', () => {
  test('the cost line name prefixes the product code', () => {
    expect(
      computeAdjustmentLineName({
        costLineName: 'equal split',
        productCode: 'REF',
        productName: 'Refrigerator',
      }),
    ).toBe('equal split - REF');
  });

  test('an empty code falls back to the product name', () => {
    expect(
      computeAdjustmentLineName({
        costLineName: 'equal split',
        productCode: '',
        productName: 'Oven',
      }),
    ).toBe('equal split - Oven');
  });

  test('a missing cost line leaves an empty prefix', () => {
    expect(
      computeAdjustmentLineName({ costLineName: null, productCode: null, productName: 'Oven' }),
    ).toBe(' - Oven');
  });

  test('nothing known gives the trailing prefix', () => {
    expect(
      computeAdjustmentLineName({
        costLineName: 'equal split',
        productCode: null,
        productName: null,
      }),
    ).toBe('equal split - ');
  });
});

describe('computeFinalCost (_compute_final_cost, :374-377)', () => {
  test('former cost plus additional landed cost', () => {
    expect(computeFinalCost(100, 20)).toBe(120);
    expect(computeFinalCost(100, -5)).toBe(95);
    expect(computeFinalCost(0, 0)).toBe(0);
  });
});

describe('_prepare_account_move_line_values (:394-400)', () => {
  test('the base line values', () => {
    expect(prepareAccountMoveLineValues({ name: 'equal split - REF', productId: 5n })).toEqual({
      name: 'equal split - REF',
      productId: 5n,
      quantity: 0,
    });
  });
});

describe('planAccountMoveLines (_create_account_move_line, :401-422)', () => {
  const base = {
    name: 'equal split - REF',
    productId: 5n,
    debitAccountId: 100n,
    creditAccountId: 200n,
  };

  test('a positive cost debits the debit account and credits the credit account', () => {
    expect(planAccountMoveLines({ ...base, additionalLandedCost: 10 })).toEqual([
      [0, 0, { name: 'equal split - REF', productId: 5n, quantity: 0, accountId: 100n, debit: 10 }],
      [
        0,
        0,
        { name: 'equal split - REF', productId: 5n, quantity: 0, accountId: 200n, credit: 10 },
      ],
    ]);
  });

  test('a negative cost reverses the entry', () => {
    expect(planAccountMoveLines({ ...base, additionalLandedCost: -10 })).toEqual([
      [
        0,
        0,
        { name: 'equal split - REF', productId: 5n, quantity: 0, accountId: 100n, credit: 10 },
      ],
      [0, 0, { name: 'equal split - REF', productId: 5n, quantity: 0, accountId: 200n, debit: 10 }],
    ]);
  });
});

describe('planAccountingEntries (_create_accounting_entries, :378-393)', () => {
  const base = {
    name: 'equal split - REF',
    productId: 5n,
    additionalLandedCost: 10,
    stockValuationAccountId: 100n,
    costProductId: 9n,
    costLineAccountId: null,
    costProductExpenseAccountId: null,
  };

  test('no cost product gives no entries', () => {
    expect(planAccountingEntries({ ...base, costProductId: null })).toEqual({ kind: 'none' });
  });

  test('without a credit account the plan reports the missing expense account', () => {
    expect(planAccountingEntries(base)).toEqual({
      kind: 'missing_expense_account',
      costProductId: 9n,
    });
  });

  test('the cost line account is the credit account', () => {
    const plan = planAccountingEntries({ ...base, costLineAccountId: 200n });
    expect(plan.kind).toBe('lines');
    if (plan.kind !== 'lines') return;
    expect(plan.commands[1]).toEqual([
      0,
      0,
      { name: 'equal split - REF', productId: 5n, quantity: 0, accountId: 200n, credit: 10 },
    ]);
  });

  test('the cost product expense account is the fallback credit account', () => {
    const plan = planAccountingEntries({ ...base, costProductExpenseAccountId: 300n });
    expect(plan.kind).toBe('lines');
    if (plan.kind !== 'lines') return;
    expect(plan.commands[1]).toEqual([
      0,
      0,
      { name: 'equal split - REF', productId: 5n, quantity: 0, accountId: 300n, credit: 10 },
    ]);
  });

  test('an empty stock valuation account stays on the debit line', () => {
    const plan = planAccountingEntries({
      ...base,
      stockValuationAccountId: null,
      costLineAccountId: 200n,
    });
    expect(plan.kind).toBe('lines');
    if (plan.kind !== 'lines') return;
    expect(plan.commands[0]).toEqual([
      0,
      0,
      { name: 'equal split - REF', productId: 5n, quantity: 0, accountId: null, debit: 10 },
    ]);
  });
});
