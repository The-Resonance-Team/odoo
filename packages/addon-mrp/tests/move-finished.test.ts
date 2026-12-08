// Odoo 20 source: odoo-old/addons/mrp/models/mrp_production.py
// _compute_move_finished_ids :877-912, _get_move_finished_values :1389-1414,
// _get_moves_finished_values :1416-1432, _create_update_move_finished :1434-1452.
// Odoo cases: test_order.py:124-127 (finished move date and destinations),
// test_order.py:432-436 (move date follows date_finished),
// test_byproduct.py (byproduct move quantities).
import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import { getMovesFinishedValues, planMoveFinishedIds } from '../index';

import type {
  ByproductRef,
  ExistingFinishedMove,
  FinishedBomRef,
  ProductionMoveRefs,
} from '../index';

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

const production = (overrides: Partial<ProductionMoveRefs> = {}): ProductionMoveRefs => ({
  id: 100n,
  name: 'MO0001',
  origin: null,
  orderpointId: null,
  dateStart: new Date('2026-01-01T08:00:00Z'),
  dateFinished: new Date('2026-01-01T09:00:00Z'),
  dateDeadline: new Date('2026-01-05T00:00:00Z'),
  pickingTypeId: 20n,
  locationSrcId: 30n,
  locationDestId: 31n,
  productionLocationId: 32n,
  productionGroupId: null,
  companyId: 1n,
  referenceIds: [5n],
  propagateCancel: true,
  sourceWarehouseId: 40n,
  destWarehouseId: 41n,
  ...overrides,
});

const byproduct = (overrides: Partial<ByproductRef> = {}): ByproductRef => ({
  id: 80n,
  productId: 12n,
  productQty: 2,
  uom: unit,
  operationId: null,
  costShare: 0,
  ...overrides,
});

const bom = (overrides: Partial<FinishedBomRef> = {}): FinishedBomRef => ({
  productQty: 4,
  uom: unit,
  byproducts: [],
  ...overrides,
});

describe('getMovesFinishedValues (mrp_production.py:1416-1432)', () => {
  const input = (overrides: Partial<Parameters<typeof getMovesFinishedValues>[0]> = {}) => ({
    production: production(),
    productId: 99n,
    productName: 'Chair',
    productQty: 8,
    uom: unit,
    bom: bom(),
    productPartnerRef: 'Chair',
    moveDestIds: [55n],
    forecastedLocationId: 60n,
    uomDigits: 2,
    ...overrides,
  });

  test('a one-level BoM generates the finished move', () => {
    // test_order.py:124-127: product, UoM, quantity, production and output
    // locations come from the MO.
    const [move] = getMovesFinishedValues(input());
    expect(move).toEqual({
      productId: 99n,
      productUomQty: 8,
      uomId: 1n,
      operationId: null,
      byproductId: null,
      date: new Date('2026-01-01T09:00:00Z'),
      dateDeadline: new Date('2026-01-05T00:00:00Z'),
      pickingTypeId: 20n,
      locationId: 32n,
      locationDestId: 31n,
      companyId: 1n,
      productionId: 100n,
      warehouseId: 41n,
      origin: 'Chair',
      referenceIds: [5n],
      propagateCancel: true,
      moveDestIds: [55n],
      costShare: 0,
      productionGroupId: null,
      forecastedLocationId: 60n,
    });
  });

  test('a byproduct quantity scales with production quantity over batch size', () => {
    const moves = getMovesFinishedValues(
      input({ productQty: 8, bom: bom({ byproducts: [byproduct()] }) }),
    );
    expect(moves.map((move) => move.productUomQty)).toEqual([8, 4]);
  });

  test('the byproduct factor is converted to the BoM UoM with UP rounding', () => {
    // One dozen produced: _compute_quantity(1 dozen, units) rounds UP to 12.
    const moves = getMovesFinishedValues(
      input({ productQty: 1, uom: dozen, bom: bom({ byproducts: [byproduct()] }) }),
    );
    expect(moves.map((move) => move.productUomQty)).toEqual([1, 6]);
  });

  test('a byproduct move has no destination moves and no forecasted location', () => {
    const [, byproductMove] = getMovesFinishedValues(
      input({ bom: bom({ byproducts: [byproduct({ operationId: 77n, costShare: 25 })] }) }),
    );
    expect(byproductMove.moveDestIds).toEqual([]);
    expect(byproductMove.forecastedLocationId).toBeUndefined();
    expect(byproductMove.operationId).toBe(77n);
    expect(byproductMove.costShare).toBe(25);
    expect(byproductMove.byproductId).toBe(80n);
  });

  test('the caller predicate skips byproducts', () => {
    const moves = getMovesFinishedValues(
      input({
        bom: bom({ byproducts: [byproduct({ id: 80n }), byproduct({ id: 81n })] }),
        shouldSkipByproduct: (bp) => bp.id === 80n,
      }),
    );
    expect(moves.map((move) => move.byproductId)).toEqual([null, 81n]);
  });

  test('the finished product cannot also be a byproduct', () => {
    expect(() =>
      getMovesFinishedValues(
        input({ productId: 12n, bom: bom({ byproducts: [byproduct({ productId: 12n })] }) }),
      ),
    ).toThrow('You cannot have Chair as the finished product and in the Byproducts');
  });
});

const existing = (overrides: Partial<ExistingFinishedMove> = {}): ExistingFinishedMove => ({
  id: 1n,
  date: null,
  dateDeadline: null,
  ...overrides,
});

describe('planMoveFinishedIds (mrp_production.py:877-912)', () => {
  const input = (overrides: Partial<Parameters<typeof planMoveFinishedIds>[0]> = {}) => ({
    state: 'draft',
    production: production(),
    productId: 99n,
    productName: 'Chair',
    productQty: 8,
    uom: unit,
    bom: bom(),
    existingMoves: [],
    productPartnerRef: 'Chair',
    moveDestIds: [],
    forecastedLocationId: null,
    uomDigits: 2,
    ...overrides,
  });

  test('a draft production removes its finished moves and regenerates them', () => {
    const plan = planMoveFinishedIds(
      input({ existingMoves: [existing({ id: 71n }), existing({ id: 72n })] }),
    );
    expect(plan.regenerate).toBe(true);
    expect(plan.removeMoveIds).toEqual([71n, 72n]);
    expect(plan.create.map((move) => move.productId)).toEqual([99n]);
    expect(plan.dateUpdates).toEqual([]);
  });

  test('a draft production without a product regenerates nothing', () => {
    const plan = planMoveFinishedIds(input({ productId: null, existingMoves: [existing()] }));
    expect(plan.regenerate).toBe(true);
    expect(plan.removeMoveIds).toEqual([1n]);
    expect(plan.create).toEqual([]);
  });

  test('a non-draft production only updates changed dates', () => {
    // test_order.py:432-436: the finished move date follows date_finished.
    const plan = planMoveFinishedIds(
      input({
        state: 'confirmed',
        existingMoves: [
          existing({ id: 71n, date: null, dateDeadline: null }),
          existing({
            id: 72n,
            date: new Date('2026-01-01T09:00:00Z'),
            dateDeadline: new Date('2026-01-05T00:00:00Z'),
          }),
        ],
      }),
    );
    expect(plan.dateUpdates).toEqual([
      {
        moveId: 71n,
        values: {
          date: new Date('2026-01-01T09:00:00Z'),
          dateDeadline: new Date('2026-01-05T00:00:00Z'),
        },
      },
    ]);
    expect(plan.regenerate).toBe(false);
  });

  test('a non-draft production without dates updates nothing', () => {
    const plan = planMoveFinishedIds(
      input({
        state: 'confirmed',
        production: production({ dateFinished: null, dateDeadline: null }),
        existingMoves: [existing({ id: 71n })],
      }),
    );
    expect(plan.dateUpdates).toEqual([]);
  });

  test('an ignored production is unchanged', () => {
    expect(planMoveFinishedIds(input({ ignored: true, existingMoves: [existing()] }))).toEqual({
      dateUpdates: [],
      regenerate: false,
      create: [],
      removeMoveIds: [],
    });
  });
});
