import { describe, expect, test } from 'bun:test';

import {
  computeAnalyticLineValuesPatch,
  computeFinishedExtraCostAmount,
  computeFinishedExtraCostUnitAmount,
  findMissingMandatoryProjectPlanNames,
  isFinishedMainProductMove,
  selectFinishedExtraCostDistribution,
  selectMoveAnalyticDistribution,
  shouldValidateMandatoryPlans,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_mrp_account/models/stock_move.py
// (pinned 67611077d3ee). Pure decisions extracted from the source; Odoo's
// project_mrp_account tests are ORM integration flows.

describe('selectMoveAnalyticDistribution (stock_move.py:10-12)', () => {
  test('uses the raw material production project distribution when present', () => {
    expect(selectMoveAnalyticDistribution({ '1': 100 }, { '2': 100 })).toEqual({ '1': 100 });
  });

  test('falls back to super when the project has no distribution', () => {
    expect(selectMoveAnalyticDistribution(null, { '2': 100 })).toEqual({ '2': 100 });
    expect(selectMoveAnalyticDistribution(undefined, { '2': 100 })).toEqual({ '2': 100 });
  });

  test('returns the fallback when neither is set', () => {
    expect(selectMoveAnalyticDistribution(null, null)).toBeNull();
  });
});

describe('computeAnalyticLineValuesPatch (stock_move.py:14-30)', () => {
  test('a raw material production marks the line as manufacturing order', () => {
    expect(
      computeAnalyticLineValuesPatch({
        hasRawMaterialProduction: true,
        moveState: 'confirmed',
        productionState: 'confirmed',
        hasProductionDateFinished: false,
        analyticDate: null,
        hasFinishedProduction: false,
        productionDisplayName: null,
        uomId: null,
      }),
    ).toEqual({ category: 'manufacturing_order' });
  });

  test('a done raw move on a done production carries the finish date', () => {
    // :18-19: when move done and production done and production.date_finished
    expect(
      computeAnalyticLineValuesPatch({
        hasRawMaterialProduction: true,
        moveState: 'done',
        productionState: 'done',
        hasProductionDateFinished: true,
        analyticDate: '2026-01-02',
        hasFinishedProduction: false,
        productionDisplayName: null,
        uomId: null,
      }),
    ).toEqual({ category: 'manufacturing_order', date: '2026-01-02' });
  });

  test('an unfinished raw move does not get a finish date', () => {
    expect(
      computeAnalyticLineValuesPatch({
        hasRawMaterialProduction: true,
        moveState: 'confirmed',
        productionState: 'done',
        hasProductionDateFinished: true,
        analyticDate: '2026-01-02',
        hasFinishedProduction: false,
        productionDisplayName: null,
        uomId: null,
      }),
    ).toEqual({ category: 'manufacturing_order' });
  });

  test('a finished production sets extra-cost name, ref, uom and category', () => {
    expect(
      computeAnalyticLineValuesPatch({
        hasRawMaterialProduction: false,
        moveState: 'done',
        productionState: null,
        hasProductionDateFinished: false,
        analyticDate: null,
        hasFinishedProduction: true,
        productionDisplayName: 'MO/001',
        uomId: 7n,
      }),
    ).toEqual({
      name: '[EXTRA COST] MO/001',
      ref: 'MO/001',
      product_uom_id: 7n,
      category: 'manufacturing_order',
    });
  });

  test('no production leaves the values untouched', () => {
    expect(
      computeAnalyticLineValuesPatch({
        hasRawMaterialProduction: false,
        moveState: 'done',
        productionState: null,
        hasProductionDateFinished: false,
        analyticDate: null,
        hasFinishedProduction: false,
        productionDisplayName: null,
        uomId: null,
      }),
    ).toEqual({});
  });
});

describe('finished extra-cost branch (stock_move.py:34-42)', () => {
  test('only the main finished product uses the extra-cost branch', () => {
    expect(isFinishedMainProductMove(true, true)).toBe(true);
    expect(isFinishedMainProductMove(true, false)).toBe(false);
    expect(isFinishedMainProductMove(false, true)).toBe(false);
  });

  test('unit amount is the producing quantity only once the move is done', () => {
    // :36-37: quantity converted to bom uom when done, else 0
    expect(computeFinishedExtraCostUnitAmount('done', 5)).toBe(5);
    expect(computeFinishedExtraCostUnitAmount('confirmed', 5)).toBe(0);
  });

  test('amount is the negative extra cost per unit', () => {
    // :38
    expect(computeFinishedExtraCostAmount(2, 5)).toBe(-10);
    expect(computeFinishedExtraCostAmount(3, 0)).toBe(-0);
  });

  test('distribution is sent only when there is an amount', () => {
    // :39
    expect(selectFinishedExtraCostDistribution({ '1': 100 }, -10)).toEqual({ '1': 100 });
    expect(selectFinishedExtraCostDistribution({ '1': 100 }, 0)).toEqual({});
  });
});

describe('mandatory plan validation (stock_move.py:47-55)', () => {
  test('missing mandatory plans on the project are reported', () => {
    expect(
      findMissingMandatoryProjectPlanNames(
        [
          { name: 'Projects', columnName: 'x_plan_projects' },
          { name: 'Dept', columnName: 'x_plan_dept' },
        ],
        { x_plan_projects: 1n, x_plan_dept: null },
      ),
    ).toEqual(['Dept']);
  });

  test('validation runs only when analytic lines exist for a production', () => {
    expect(shouldValidateMandatoryPlans(true, true)).toBe(true);
    expect(shouldValidateMandatoryPlans(false, true)).toBe(false);
    expect(shouldValidateMandatoryPlans(true, false)).toBe(false);
  });
});
