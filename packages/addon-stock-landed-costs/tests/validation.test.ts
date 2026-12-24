import { describe, expect, test } from 'bun:test';

import {
  planCostValidation,
  selectCostsWithoutAdjustmentLines,
  selectRevaluedMoveIds,
  shouldComputeLandedCost,
  shouldCreateAccountingEntries,
  shouldCreateLandedCostAccountMove,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// button_validate at lines 113-163, compute_landed_cost at :240-252.

describe('compute_landed_cost (:240-252)', () => {
  test('a cost needs cost lines and targeted moves', () => {
    expect(shouldComputeLandedCost({ costLineCount: 0, targetedMoveCount: 5 })).toBe(false);
    expect(shouldComputeLandedCost({ costLineCount: 3, targetedMoveCount: 0 })).toBe(false);
    expect(shouldComputeLandedCost({ costLineCount: 1, targetedMoveCount: 1 })).toBe(true);
  });
});

describe('button_validate (:113-163)', () => {
  test('only costs without adjustment lines are computed first (:115-117)', () => {
    const costs = [
      { id: 1n, valuationLineCount: 0 },
      { id: 2n, valuationLineCount: 3 },
      { id: 3n, valuationLineCount: 0 },
    ];
    expect(selectCostsWithoutAdjustmentLines(costs).map((cost) => cost.id)).toEqual([1n, 3n]);
  });

  test('accounting entries need a move and a real-time valued product (:129-133)', () => {
    expect(shouldCreateAccountingEntries({ moveId: null, productValuation: 'real_time' })).toBe(
      false,
    );
    expect(shouldCreateAccountingEntries({ moveId: 1n, productValuation: 'manual_periodic' })).toBe(
      false,
    );
    expect(shouldCreateAccountingEntries({ moveId: 1n, productValuation: 'real_time' })).toBe(true);
  });

  test('the account move is created only with prepared lines (:143-146)', () => {
    expect(shouldCreateLandedCostAccountMove(0)).toBe(false);
    expect(shouldCreateLandedCostAccountMove(2)).toBe(true);
  });

  test('the revalued move ids are deduplicated (:158-160)', () => {
    expect(selectRevaluedMoveIds([2n, null, 1n, 2n])).toEqual([2n, 1n]);
  });

  test('the validation plan creates and posts the move only with lines', () => {
    expect(planCostValidation({ accountMoveLineCount: 0, adjustmentMoveIds: [1n] })).toEqual({
      state: 'done',
      createAccountMove: false,
      postAccountMove: false,
      revalueMoveIds: [1n],
    });
    expect(planCostValidation({ accountMoveLineCount: 2, adjustmentMoveIds: [1n, 1n] })).toEqual({
      state: 'done',
      createAccountMove: true,
      postAccountMove: true,
      revalueMoveIds: [1n],
    });
  });
});
