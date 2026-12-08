// Odoo 20 source: odoo-old/addons/mrp/models/mrp_production.py
// _compute_move_raw_ids :851-874.
import { describe, expect, test } from 'bun:test';

import { planMoveRawIds } from '../index';

import type { MoveRawPlanInput } from '../index';
import { bom, existingRawMove, production, unit } from './fixtures';

const input = (overrides: Partial<MoveRawPlanInput> = {}): MoveRawPlanInput => ({
  state: 'draft',
  production: production(),
  bom: bom(),
  originProductId: 99n,
  productId: 99n,
  productQty: 4,
  uom: unit,
  uomDigits: 2,
  existingMoves: [],
  ...overrides,
});

describe('planMoveRawIds (mrp_production.py:851-874)', () => {
  test('a draft production creates one move per BoM line', () => {
    const plan = planMoveRawIds(input());
    expect(plan.keepManualMoveIds).toEqual([]);
    expect(plan.create.map((move) => move.bomLineId)).toEqual([1n, 2n]);
    expect(plan.update).toEqual([]);
    expect(plan.removeMoveIds).toEqual([]);
  });

  test('existing BoM-line moves are updated in place', () => {
    const plan = planMoveRawIds(
      input({
        existingMoves: [
          existingRawMove({ id: 71n, bomLineId: 1n, bomId: 50n }),
          existingRawMove({ id: 72n, bomLineId: 2n, bomId: 50n }),
        ],
      }),
    );
    expect(plan.create).toEqual([]);
    expect(plan.update.map((update) => update.moveId)).toEqual([71n, 72n]);
    expect(plan.removeMoveIds).toEqual([]);
  });

  test('manual moves stay linked', () => {
    const plan = planMoveRawIds(input({ existingMoves: [existingRawMove({ id: 70n })] }));
    expect(plan.keepManualMoveIds).toEqual([70n]);
    expect(plan.create.length).toBe(2);
  });

  test('without a BoM the BoM-line moves are removed and manual moves kept', () => {
    const plan = planMoveRawIds(
      input({
        bom: null,
        existingMoves: [
          existingRawMove({ id: 70n }),
          existingRawMove({ id: 71n, bomLineId: 1n, bomId: 50n }),
        ],
      }),
    );
    expect(plan.keepManualMoveIds).toEqual([70n]);
    expect(plan.create).toEqual([]);
    expect(plan.removeMoveIds).toEqual([71n]);
  });

  test('a zero production quantity removes the BoM-line moves', () => {
    const plan = planMoveRawIds(
      input({
        productQty: 0,
        existingMoves: [existingRawMove({ id: 71n, bomLineId: 1n, bomId: 50n })],
      }),
    );
    expect(plan.create).toEqual([]);
    expect(plan.removeMoveIds).toEqual([71n]);
  });

  test('moves of another BoM are removed and the current lines created', () => {
    const plan = planMoveRawIds(
      input({ existingMoves: [existingRawMove({ id: 71n, bomLineId: 9n, bomId: 49n })] }),
    );
    expect(plan.create.map((move) => move.bomLineId)).toEqual([1n, 2n]);
    expect(plan.removeMoveIds).toEqual([71n]);
  });

  test('a skipped BoM line is not generated and its move is removed', () => {
    const plan = planMoveRawIds(
      input({
        existingMoves: [
          existingRawMove({ id: 71n, bomLineId: 1n, bomId: 50n, skipped: true }),
          existingRawMove({ id: 72n, bomLineId: 2n, bomId: 50n }),
        ],
        shouldSkipLine: (line) => line.id === 1n,
      }),
    );
    expect(plan.create).toEqual([]);
    expect(plan.update.map((update) => update.moveId)).toEqual([72n]);
    expect(plan.removeMoveIds).toEqual([71n]);
  });

  test('a skipped existing move is removed even without the predicate', () => {
    const plan = planMoveRawIds(
      input({
        existingMoves: [existingRawMove({ id: 71n, bomLineId: 1n, bomId: 50n, skipped: true })],
      }),
    );
    expect(plan.update).toEqual([]);
    expect(plan.removeMoveIds).toEqual([71n]);
    expect(plan.create.map((move) => move.bomLineId)).toEqual([1n, 2n]);
  });

  test('a non-draft production or a skipped compute leaves the moves unchanged', () => {
    const moves = [existingRawMove({ id: 71n, bomLineId: 1n, bomId: 50n })];
    expect(planMoveRawIds(input({ state: 'confirmed', existingMoves: moves }))).toEqual({
      keepManualMoveIds: [],
      create: [],
      update: [],
      removeMoveIds: [],
    });
    expect(planMoveRawIds(input({ skipCompute: true, existingMoves: moves }))).toEqual({
      keepManualMoveIds: [],
      create: [],
      update: [],
      removeMoveIds: [],
    });
  });
});
