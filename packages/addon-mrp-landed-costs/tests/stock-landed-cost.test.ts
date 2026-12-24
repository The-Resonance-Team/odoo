import { describe, expect, test } from 'bun:test';

import {
  MRP_LANDED_COST_TARGET_MANUFACTURING,
  computeMrpProductionsCount,
  computeTargetedMoveIds,
  shouldClearMrpProductionIds,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_landed_costs/models/stock_landed_cost.py.
// Odoo cases: test_stock_landed_costs_mrp.py:124-175 (test_landed_cost_on_mrp
// validates a manufacturing landed cost on the single finished move) and
// :254-294 (test_landed_cost_on_mrp_03 excludes byproducts without cost_share).

describe('shouldClearMrpProductionIds (_onchange_target_model, stock_landed_cost.py:19-23)', () => {
  test('keeps manufacturing orders when the target is manufacturing', () => {
    expect(shouldClearMrpProductionIds(MRP_LANDED_COST_TARGET_MANUFACTURING)).toBe(false);
    expect(shouldClearMrpProductionIds('manufacturing')).toBe(false);
  });

  test('clears manufacturing orders when the target is not manufacturing', () => {
    expect(shouldClearMrpProductionIds('picking')).toBe(true);
    expect(shouldClearMrpProductionIds('')).toBe(true);
  });
});

describe('computeMrpProductionsCount (_compute_mrp_productions_count, stock_landed_cost.py:36-39)', () => {
  test('counts the selected manufacturing orders', () => {
    expect(computeMrpProductionsCount([])).toBe(0);
    expect(computeMrpProductionsCount([10n, 20n])).toBe(2);
  });
});

describe('computeTargetedMoveIds (_get_targeted_move_ids, stock_landed_cost.py:25-30)', () => {
  test('adds finished moves of the manufacturing orders to the base moves', () => {
    // test_landed_cost_on_mrp: the MO's finished move is the landed-cost target.
    expect(
      computeTargetedMoveIds({
        baseMoveIds: [],
        finishedMoveIds: [101n],
        byproductMoves: [],
      }),
    ).toEqual([101n]);
  });

  test('unions base and finished moves without duplicates', () => {
    expect(
      computeTargetedMoveIds({
        baseMoveIds: [50n, 101n],
        finishedMoveIds: [101n, 102n],
        byproductMoves: [],
      }),
    ).toEqual([50n, 101n, 102n]);
  });

  test('excludes byproduct moves with no cost share (test_landed_cost_on_mrp_03)', () => {
    // test_landed_cost_on_mrp_03: byproduct1 has cost_share 100 (kept),
    // byproduct2 has cost_share 0 (excluded from valuation adjustment lines).
    expect(
      computeTargetedMoveIds({
        baseMoveIds: [],
        finishedMoveIds: [200n, 201n, 202n],
        byproductMoves: [
          { id: 201n, costShare: 100 },
          { id: 202n, costShare: 0 },
        ],
      }),
    ).toEqual([200n, 201n]);
  });

  test('treats a null cost share as no share', () => {
    expect(
      computeTargetedMoveIds({
        baseMoveIds: [],
        finishedMoveIds: [300n, 301n],
        byproductMoves: [{ id: 301n, costShare: null }],
      }),
    ).toEqual([300n]);
  });

  test('removes an excluded byproduct even when present in base moves', () => {
    expect(
      computeTargetedMoveIds({
        baseMoveIds: [400n],
        finishedMoveIds: [401n],
        byproductMoves: [{ id: 400n, costShare: 0 }],
      }),
    ).toEqual([401n]);
  });
});
