import { describe, expect, test } from 'bun:test';

import {
  MANUFACTURING_TARGET_MODEL,
  prepareValuationAdjustmentLineValues,
  shouldApplyManufacturingAnalyticDistribution,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_mrp_stock_landed_costs/models/
//   stock_landed_costs.py:9-13
// The base values come from stock_landed_costs/models/stock_landed_cost.py
// :395-399 and the project distribution from analytic/models/analytic_line.py
// :71-73. project_mrp_stock_landed_costs ships no tests/ directory at the pin,
// so the expected values are derived from the source branches.

const baseValues = {
  name: 'Freight on finished goods',
  product_id: 17n,
  quantity: 0,
};

const projectDistribution = { '7,8': 100 };

describe('shouldApplyManufacturingAnalyticDistribution (:11)', () => {
  test('only the manufacturing target model applies the distribution', () => {
    expect(MANUFACTURING_TARGET_MODEL).toBe('manufacturing');
    expect(shouldApplyManufacturingAnalyticDistribution('manufacturing')).toBe(true);
    expect(shouldApplyManufacturingAnalyticDistribution('picking')).toBe(false);
    expect(shouldApplyManufacturingAnalyticDistribution(null)).toBe(false);
    expect(shouldApplyManufacturingAnalyticDistribution(undefined)).toBe(false);
    expect(shouldApplyManufacturingAnalyticDistribution('')).toBe(false);
    expect(shouldApplyManufacturingAnalyticDistribution('Manufacturing')).toBe(false);
  });
});

describe('prepareValuationAdjustmentLineValues (:9-13)', () => {
  test('manufacturing sets the project analytic distribution over the base values (:12)', () => {
    expect(
      prepareValuationAdjustmentLineValues({
        baseValues,
        targetModel: 'manufacturing',
        analyticDistribution: projectDistribution,
      }),
    ).toEqual({ ...baseValues, analytic_distribution: projectDistribution });
  });

  test('manufacturing with no analytic accounts sets an empty distribution', () => {
    expect(
      prepareValuationAdjustmentLineValues({
        baseValues,
        targetModel: 'manufacturing',
        analyticDistribution: {},
      }),
    ).toEqual({ ...baseValues, analytic_distribution: {} });
  });

  test('manufacturing sets a null distribution when the caller supplies no project distribution', () => {
    expect(
      prepareValuationAdjustmentLineValues({
        baseValues,
        targetModel: 'manufacturing',
        analyticDistribution: null,
      }),
    ).toEqual({ ...baseValues, analytic_distribution: null });
  });

  test('picking leaves the base values untouched (:11)', () => {
    expect(
      prepareValuationAdjustmentLineValues({
        baseValues,
        targetModel: 'picking',
        analyticDistribution: projectDistribution,
      }),
    ).toEqual(baseValues);
  });

  test('a missing or unknown target model leaves the base values untouched', () => {
    for (const targetModel of [null, undefined, '', 'Manufacturing', 'other']) {
      expect(
        prepareValuationAdjustmentLineValues({
          baseValues,
          targetModel,
          analyticDistribution: projectDistribution,
        }),
      ).toEqual(baseValues);
    }
  });

  test('a non-manufacturing target preserves a distribution already set by super()', () => {
    const inherited = { analytic_distribution: { '3': 50 }, ...baseValues };
    expect(
      prepareValuationAdjustmentLineValues({
        baseValues: inherited,
        targetModel: 'picking',
        analyticDistribution: projectDistribution,
      }),
    ).toEqual(inherited);
  });

  test('manufacturing overrides a distribution already set by super()', () => {
    const inherited = { analytic_distribution: { '3': 50 }, ...baseValues };
    expect(
      prepareValuationAdjustmentLineValues({
        baseValues: inherited,
        targetModel: 'manufacturing',
        analyticDistribution: projectDistribution,
      }),
    ).toEqual({ ...baseValues, analytic_distribution: projectDistribution });
  });

  test('the base values are not mutated', () => {
    const input = { ...baseValues };
    prepareValuationAdjustmentLineValues({
      baseValues: input,
      targetModel: 'manufacturing',
      analyticDistribution: projectDistribution,
    });
    expect(input).toEqual(baseValues);
  });
});
