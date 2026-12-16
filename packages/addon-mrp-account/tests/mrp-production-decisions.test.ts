import { describe, expect, test } from 'bun:test';

import {
  canChangeDateFinished,
  computeExtraCostOnCreate,
  computeShowValuation,
  computeWipMoveCount,
  planLabourPosting,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/mrp_production.py.

describe('computeShowValuation (mrp_production.py:20-22)', () => {
  test('any done finished move shows valuation', () => {
    expect(computeShowValuation(['assigned', 'done'])).toBe(true);
  });

  test('no done finished move hides it', () => {
    expect(computeShowValuation([])).toBe(false);
    expect(computeShowValuation(['cancel', 'assigned'])).toBe(false);
  });
});

describe('computeWipMoveCount (mrp_production.py:24-27)', () => {
  test('counts the WIP entries', () => {
    expect(computeWipMoveCount([1n, 2n])).toBe(2);
    expect(computeWipMoveCount([])).toBe(0);
  });
});

describe('computeExtraCostOnCreate (mrp_production.py:29-35)', () => {
  test('a BoM copies its extra cost', () => {
    expect(computeExtraCostOnCreate({ bomId: 5n, bomExtraCost: 7.5 })).toBe(7.5);
  });

  test('no BoM leaves the default', () => {
    expect(computeExtraCostOnCreate({ bomId: null, bomExtraCost: 7.5 })).toBeNull();
  });
});

describe('canChangeDateFinished (mrp_production.py:37-43)', () => {
  const production = {
    state: 'done',
    dateFinished: new Date('2026-01-01T00:00:00Z'),
    hasStockMoveAccountMove: true,
    hasWorkorderTimeAccountMoveLine: false,
  };
  const base = {
    changesDateFinished: true,
    changesState: false,
    newDateFinished: new Date('2026-01-02T00:00:00Z'),
    productions: [production],
  };

  test('a done production with journal entries cannot change its end date', () => {
    expect(canChangeDateFinished(base)).toBe(false);
    expect(
      canChangeDateFinished({
        ...base,
        productions: [
          { ...production, hasStockMoveAccountMove: false, hasWorkorderTimeAccountMoveLine: true },
        ],
      }),
    ).toBe(false);
  });

  test('the same date, a state write or no journal entries are allowed', () => {
    expect(
      canChangeDateFinished({ ...base, newDateFinished: new Date('2026-01-01T00:00:00Z') }),
    ).toBe(true);
    expect(canChangeDateFinished({ ...base, changesState: true })).toBe(true);
    expect(
      canChangeDateFinished({
        ...base,
        productions: [{ ...production, hasStockMoveAccountMove: false }],
      }),
    ).toBe(true);
  });

  test('a non-done production is ignored, and no date change skips the check', () => {
    expect(
      canChangeDateFinished({ ...base, productions: [{ ...production, state: 'confirmed' }] }),
    ).toBe(true);
    expect(canChangeDateFinished({ ...base, changesDateFinished: false })).toBe(true);
  });
});

describe('planLabourPosting (mrp_production.py:134-172)', () => {
  const base = {
    productValuation: 'real_time' as const,
    productionLocationValuationAccountId: 9n,
    hasWorkorderTimeAccountMoveLine: false,
    productExpenseAccountId: 3n,
    workorders: [
      { expenseAccountId: 1n, cost: 10.005 },
      { expenseAccountId: 2n, cost: 20.005 },
      { expenseAccountId: null, cost: 5.005 },
    ],
    currencyRounding: 0.01,
  };

  test('labour is grouped by account and the valuation account is credited', () => {
    // Odoo case: test_mrp_account.py:405-422 (labour posting at currency precision).
    const plan = planLabourPosting(base);
    expect(plan.shouldPost).toBe(true);
    expect(plan.workcenterCost).toBeCloseTo(35.03, 10);
    expect(plan.lines.map((line) => line.accountId)).toEqual([1n, 2n, 3n, 9n]);
    expect(plan.lines[0].amount).toBeCloseTo(10.01, 10);
    expect(plan.lines[1].amount).toBeCloseTo(20.01, 10);
    expect(plan.lines[2].amount).toBeCloseTo(5.01, 10);
    expect(plan.lines[3].amount).toBeCloseTo(-35.03, 10);
  });

  test('non-real-time valuation does not post', () => {
    expect(planLabourPosting({ ...base, productValuation: 'periodic' }).shouldPost).toBe(false);
  });

  test('no production valuation account does not post', () => {
    expect(
      planLabourPosting({ ...base, productionLocationValuationAccountId: null }).shouldPost,
    ).toBe(false);
  });

  test('an existing account move line does not post twice', () => {
    expect(planLabourPosting({ ...base, hasWorkorderTimeAccountMoveLine: true }).shouldPost).toBe(
      false,
    );
  });

  test('a cost that rounds to zero does not post', () => {
    const plan = planLabourPosting({
      ...base,
      workorders: [{ expenseAccountId: 1n, cost: 0.001 }],
    });
    expect(plan.shouldPost).toBe(false);
    expect(plan.workcenterCost).toBe(0);
  });
});
