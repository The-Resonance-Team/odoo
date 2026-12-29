// Pure port of Odoo 20 project_mrp_account stock.move extension.
// Source: odoo-old/addons/project_mrp_account/models/stock_move.py
// (pinned 67611077d3ee)
//   _get_analytic_distribution     :10-12
//   _prepare_analytic_line_values  :14-30
//   _prepare_analytic_lines        :32-55
// The ORM, UoM conversion, context_today, _perform_analytic_distribution and
// ValidationError raise stay in the caller.

/**
 * `_get_analytic_distribution` (stock_move.py:10-12): use the raw material
 * production's project distribution when present, otherwise fall back to the
 * super distribution.
 */
export function selectMoveAnalyticDistribution<T>(
  projectDistribution: T | null | undefined,
  superDistribution: T | null | undefined,
): T | null | undefined {
  return projectDistribution || superDistribution;
}

export interface AnalyticLineValuesPatchInput {
  /** The move is linked to a raw material production. */
  readonly hasRawMaterialProduction: boolean;
  /** The move state (`self.state`). */
  readonly moveState: string;
  /** The raw material production state, when present. */
  readonly productionState: string | null;
  /** The raw material production finish date is set. */
  readonly hasProductionDateFinished: boolean;
  /** The caller-resolved date (fields.Date.context_today result). */
  readonly analyticDate: string | null;
  /** The move is linked to a finished production (`self.production_id`). */
  readonly hasFinishedProduction: boolean;
  /** The finished production display name. */
  readonly productionDisplayName: string | null;
  /** The move UoM id. */
  readonly uomId: bigint | null;
}

export interface AnalyticLineValuesPatch {
  readonly category?: 'manufacturing_order';
  readonly date?: string;
  readonly name?: string;
  readonly ref?: string;
  readonly product_uom_id?: bigint;
}

/**
 * `_prepare_analytic_line_values` (stock_move.py:14-30): the patch applied on
 * top of super()'s values. A raw material production marks the line as a
 * manufacturing order and, when both move and production are done with a finish
 * date, carries the production finish date. A finished production overwrites
 * the name/ref/uom/category with the extra-cost values.
 */
export function computeAnalyticLineValuesPatch(
  input: AnalyticLineValuesPatchInput,
): AnalyticLineValuesPatch {
  const patch: {
    category?: 'manufacturing_order';
    date?: string;
    name?: string;
    ref?: string;
    product_uom_id?: bigint;
  } = {};
  if (input.hasRawMaterialProduction) {
    patch.category = 'manufacturing_order';
    if (
      input.moveState === 'done' &&
      input.productionState === 'done' &&
      input.hasProductionDateFinished &&
      input.analyticDate != null
    ) {
      patch.date = input.analyticDate;
    }
  }
  if (input.hasFinishedProduction) {
    if (input.productionDisplayName != null) {
      patch.name = '[EXTRA COST] ' + input.productionDisplayName;
      patch.ref = input.productionDisplayName;
    }
    if (input.uomId != null) {
      patch.product_uom_id = input.uomId;
    }
    patch.category = 'manufacturing_order';
  }
  return patch;
}

/**
 * `_prepare_analytic_lines` (stock_move.py:34-35): the finished-product
 * extra-cost branch applies only when the move is the production's main
 * finished product.
 */
export function isFinishedMainProductMove(
  hasFinishedProduction: boolean,
  isMainProduct: boolean,
): boolean {
  return hasFinishedProduction && isMainProduct;
}

/**
 * `_prepare_analytic_lines` (stock_move.py:36-37): the unit amount is the
 * producing quantity converted from the production UoM to the BoM UoM when the
 * move is done, else 0. The UoM conversion is caller-supplied.
 */
export function computeFinishedExtraCostUnitAmount(
  moveState: string,
  quantityInBomUom: number,
): number {
  return moveState === 'done' ? quantityInBomUom : 0;
}

/** `_prepare_analytic_lines` (stock_move.py:38): amount is the negative extra cost. */
export function computeFinishedExtraCostAmount(extraCost: number, unitAmount: number): number {
  return -extraCost * unitAmount;
}

/**
 * `_prepare_analytic_lines` (stock_move.py:39): the distribution is only sent
 * when there is an amount to post.
 */
export function selectFinishedExtraCostDistribution<T>(
  projectDistribution: T | null | undefined,
  amount: number,
): T | {} {
  return amount ? (projectDistribution ?? {}) : {};
}

/** A mandatory plan returned by `project._get_mandatory_plans()` (:48-50). */
export interface MandatoryPlan {
  readonly name: string;
  readonly columnName: string;
}

/**
 * `_prepare_analytic_lines` (stock_move.py:47-55): after computing analytic
 * line values, missing mandatory plans on the production's project block
 * posting. The plans come from `project._get_mandatory_plans()` (already
 * mandatory). Returns the missing plan names; Odoo raises a ValidationError when
 * non-empty.
 */
export function findMissingMandatoryProjectPlanNames(
  plans: readonly MandatoryPlan[],
  projectPlanValueByColumn: Readonly<Record<string, unknown>>,
): string[] {
  return plans
    .filter((plan) => !projectPlanValueByColumn[plan.columnName])
    .map((plan) => plan.name);
}

/** `_prepare_analytic_lines` (stock_move.py:47): validation runs only when lines exist. */
export function shouldValidateMandatoryPlans(
  hasAnalyticLineValues: boolean,
  hasProduction: boolean,
): boolean {
  return hasAnalyticLineValues && hasProduction;
}
