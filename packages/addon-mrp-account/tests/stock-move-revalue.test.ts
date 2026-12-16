import { describe, expect, test } from 'bun:test';

import { planFinishedMoveRevalue } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/stock_move.py:12-23.
// Odoo cases: test_valuation_layers.py:94-113 (an incoming component value
// update revalues the finished product).

const production = {
  productionId: 5n,
  state: 'done',
  finishedMoves: [
    {
      id: 10n,
      state: 'done',
      productCostMethod: 'fifo' as const,
      date: new Date('2026-01-03T00:00:00Z'),
    },
    {
      id: 11n,
      state: 'done',
      productCostMethod: 'average' as const,
      date: new Date('2026-01-01T00:00:00Z'),
    },
    {
      id: 12n,
      state: 'cancel',
      productCostMethod: 'fifo' as const,
      date: new Date('2025-12-01T00:00:00Z'),
    },
    {
      id: 13n,
      state: 'done',
      productCostMethod: 'standard' as const,
      date: new Date('2025-12-01T00:00:00Z'),
    },
  ],
};

describe('planFinishedMoveRevalue (stock_move.py:12-23)', () => {
  test('a changed FIFO/AVCO component revalues the done finished moves', () => {
    const plan = planFinishedMoveRevalue(
      [{ productCostMethod: 'fifo', rawMaterialProductionId: 5n }],
      [production],
    );
    expect(plan.finishedMoveIds).toEqual([10n, 11n]);
    expect(plan.recomputeDate).toEqual(new Date('2026-01-01T00:00:00Z'));
  });

  test('a standard component, a non-done production or no production changes nothing', () => {
    expect(
      planFinishedMoveRevalue(
        [{ productCostMethod: 'standard', rawMaterialProductionId: 5n }],
        [production],
      ).finishedMoveIds,
    ).toEqual([]);
    expect(
      planFinishedMoveRevalue(
        [{ productCostMethod: 'fifo', rawMaterialProductionId: 5n }],
        [{ ...production, state: 'confirmed' }],
      ).finishedMoveIds,
    ).toEqual([]);
    expect(
      planFinishedMoveRevalue(
        [{ productCostMethod: 'fifo', rawMaterialProductionId: null }],
        [production],
      ).finishedMoveIds,
    ).toEqual([]);
  });

  test('skip_check returns no plan', () => {
    expect(
      planFinishedMoveRevalue(
        [{ productCostMethod: 'fifo', rawMaterialProductionId: 5n }],
        [production],
        true,
      ),
    ).toEqual({ finishedMoveIds: [], recomputeDate: null });
  });

  test('one finished move is planned once', () => {
    const plan = planFinishedMoveRevalue(
      [
        { productCostMethod: 'fifo', rawMaterialProductionId: 5n },
        { productCostMethod: 'average', rawMaterialProductionId: 5n },
      ],
      [production, { ...production }],
    );
    expect(plan.finishedMoveIds).toEqual([10n, 11n]);
  });
});
