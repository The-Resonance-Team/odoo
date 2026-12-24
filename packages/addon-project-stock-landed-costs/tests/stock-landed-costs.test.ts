import { describe, expect, test } from 'bun:test';

import {
  LANDED_COST_TARGET_MODEL_PICKING,
  prepareLandedCostMoveLineValues,
  shouldApplyProjectAnalyticDistribution,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_stock_landed_costs/models/stock_landed_costs.py
//   StockValuationAdjustmentLines._prepare_account_move_line_values :9-13
// The base values are those of stock_landed_cost.py:395-399.
// project_stock_landed_costs ships no tests/ directory at the pin; the
// expectations below are transcribed from the source and the analytic
// distribution contract of analytic/models/analytic_line.py:71-73.

const baseValues = { name: 'Freight - PRODUCT', product_id: 42, quantity: 0 };

describe('shouldApplyProjectAnalyticDistribution (:11)', () => {
  test('only the picking target model applies', () => {
    expect(LANDED_COST_TARGET_MODEL_PICKING).toBe('picking');
    expect(shouldApplyProjectAnalyticDistribution('picking')).toBe(true);
    expect(shouldApplyProjectAnalyticDistribution('move')).toBe(false);
    expect(shouldApplyProjectAnalyticDistribution('')).toBe(false);
  });
});

describe('prepareLandedCostMoveLineValues (:9-13)', () => {
  test('attaches the project distribution for picking-targeted costs', () => {
    expect(
      prepareLandedCostMoveLineValues({
        baseValues,
        targetModel: 'picking',
        projectAnalyticDistribution: { '12,34': 100 },
      }),
    ).toEqual({
      name: 'Freight - PRODUCT',
      product_id: 42,
      quantity: 0,
      analytic_distribution: { '12,34': 100 },
    });
  });

  test('assigns an empty distribution when the project has no analytic accounts', () => {
    // analytic_line.py:71-73: _get_analytic_distribution returns {} when no accounts.
    expect(
      prepareLandedCostMoveLineValues({
        baseValues,
        targetModel: 'picking',
        projectAnalyticDistribution: {},
      }),
    ).toEqual({ ...baseValues, analytic_distribution: {} });
  });

  test('a null distribution (no move, picking or project) becomes {}', () => {
    expect(
      prepareLandedCostMoveLineValues({
        baseValues,
        targetModel: 'picking',
        projectAnalyticDistribution: null,
      }),
    ).toEqual({ ...baseValues, analytic_distribution: {} });
  });

  test('the distribution key replaces any analytic_distribution in the base values', () => {
    expect(
      prepareLandedCostMoveLineValues({
        baseValues: { ...baseValues, analytic_distribution: { '99': 100 } },
        targetModel: 'picking',
        projectAnalyticDistribution: null,
      }),
    ).toEqual({ ...baseValues, analytic_distribution: {} });
  });

  test('another target model leaves the base values untouched', () => {
    const values = prepareLandedCostMoveLineValues({
      baseValues: { ...baseValues, analytic_distribution: { '99': 100 } },
      targetModel: 'other',
      projectAnalyticDistribution: { '12': 100 },
    });
    expect(values).toEqual({ ...baseValues, analytic_distribution: { '99': 100 } });
  });

  test('returns a fresh object and leaves the input untouched', () => {
    const input = {
      baseValues,
      targetModel: 'picking',
      projectAnalyticDistribution: { '12': 100 },
    };
    const result = prepareLandedCostMoveLineValues(input);
    expect(result).not.toBe(baseValues);
    expect(baseValues).not.toHaveProperty('analytic_distribution');
  });
});
