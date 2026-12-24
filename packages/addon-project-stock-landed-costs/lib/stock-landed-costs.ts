// Pure port of Odoo 20 project_stock_landed_costs
// (odoo-old/addons/project_stock_landed_costs/models/stock_landed_costs.py:9-13).
// The super() result, the cost target_model and the project's analytic
// distribution are plain inputs; no ORM or recordset is carried over.

import type { AnalyticDistribution } from '@odoo/addon-analytic';

/** `stock.landed.cost.target_model` value this bridge applies to (:11). */
export const LANDED_COST_TARGET_MODEL_PICKING = 'picking';

/** `super()._prepare_account_move_line_values()` (stock_landed_cost.py:395-399): name, product_id, quantity. */
export interface LandedCostMoveLineValues extends Readonly<Record<string, unknown>> {}

export interface PrepareLandedCostMoveLineValuesInput {
  /** `super()._prepare_account_move_line_values()`, already computed by the caller. */
  readonly baseValues: LandedCostMoveLineValues;
  /** `self.cost_id.target_model`. */
  readonly targetModel: string;
  /**
   * `self.move_id.picking_id.project_id._get_analytic_distribution()`;
   * null when there is no move, picking or project (Odoo returns `{}`).
   */
  readonly projectAnalyticDistribution: AnalyticDistribution | null;
}

/** The `self.cost_id.target_model == 'picking'` guard (:11). */
export function shouldApplyProjectAnalyticDistribution(targetModel: string): boolean {
  return targetModel === LANDED_COST_TARGET_MODEL_PICKING;
}

/**
 * `StockValuationAdjustmentLines._prepare_account_move_line_values`
 * (stock_landed_costs.py:9-13): for picking-targeted landed costs, attach the
 * picking project's analytic distribution to the base account move line values.
 * Odoo assigns the key unconditionally inside the guard, so an empty `{}`
 * still replaces any `analytic_distribution` already present in `baseValues`.
 * Odoo mutates `res` in place; the port returns a new object.
 */
export function prepareLandedCostMoveLineValues(
  input: PrepareLandedCostMoveLineValuesInput,
): LandedCostMoveLineValues {
  if (!shouldApplyProjectAnalyticDistribution(input.targetModel)) {
    return { ...input.baseValues };
  }
  return {
    ...input.baseValues,
    analytic_distribution: input.projectAnalyticDistribution ?? {},
  };
}
