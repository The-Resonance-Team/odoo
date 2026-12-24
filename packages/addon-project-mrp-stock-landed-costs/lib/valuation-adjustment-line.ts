// Pure port of Odoo 20 project_mrp_stock_landed_costs.
// Source: odoo-old/addons/project_mrp_stock_landed_costs/models/
//   stock_landed_costs.py:6-13
//   StockValuationAdjustmentLines._prepare_account_move_line_values :9-13
// The base values from super() (stock_landed_costs/models/stock_landed_cost.py
// :395-399), the cost target model and the project analytic distribution are
// plain inputs; the ORM traversal and the account move line writes stay with
// the caller.

import type { AnalyticDistribution } from '@odoo/addon-analytic/distribution';

/** `stock.landed.cost.target_model`: 'picking' plus 'manufacturing' from mrp_landed_costs. */
export type LandedCostTargetModel = 'picking' | 'manufacturing' | (string & {});

/** Values returned by `super()._prepare_account_move_line_values()` (:10). */
export type BaseValuationAdjustmentLineValues = Readonly<Record<string, unknown>>;

/** Values for the account move line generated from a valuation adjustment line. */
export type ValuationAdjustmentLineValues = Readonly<Record<string, unknown>>;

export interface PrepareValuationAdjustmentLineValuesInput {
  /** `super()._prepare_account_move_line_values()` (:10). */
  readonly baseValues: BaseValuationAdjustmentLineValues;
  /** `self.cost_id.target_model` (:11). */
  readonly targetModel: LandedCostTargetModel | null | undefined;
  /**
   * `self.move_id.production_id.project_id._get_analytic_distribution()` (:12).
   * Odoo's analytic mixin returns a dict (`{}` with no accounts); `null`
   * represents a false/empty value supplied by the caller.
   */
  readonly analyticDistribution: AnalyticDistribution | null;
}

/** The `target_model` value that opts into the project analytic distribution (:11). */
export const MANUFACTURING_TARGET_MODEL = 'manufacturing' as const;

/** Whether the project's analytic distribution is applied (:11). */
export function shouldApplyManufacturingAnalyticDistribution(
  targetModel: LandedCostTargetModel | null | undefined,
): boolean {
  return targetModel === MANUFACTURING_TARGET_MODEL;
}

/**
 * `_prepare_account_move_line_values` (:9-13): adds the manufacturing
 * project's analytic distribution on top of the base account move line values
 * when the landed cost targets manufacturing orders, and leaves every other
 * target model's values alone. Returns a new object and never mutates the
 * input; Odoo mutates the dict in place.
 */
export function prepareValuationAdjustmentLineValues(
  input: PrepareValuationAdjustmentLineValuesInput,
): ValuationAdjustmentLineValues {
  const values: Record<string, unknown> = { ...input.baseValues };
  if (shouldApplyManufacturingAnalyticDistribution(input.targetModel)) {
    values.analytic_distribution = input.analyticDistribution;
  }
  return values;
}
