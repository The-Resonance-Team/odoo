// Pure port of Odoo 20 project_stock_account stock.move analytic bridges.
// Source: odoo-old/addons/project_stock_account/models/stock_move.py (pinned
// 67611077d3ee)
//   _create_analytic_move         :11-14
//   _get_analytic_distribution    :16-18
//   _prepare_analytic_line_values :20-25
//   _get_valid_moves_domain       :27-28
//   _prepare_analytic_lines       :30-43
// The ORM searches, the super() chain, the analytic-line create/unlink and the
// ValidationError raise stay in the caller; each function returns the decision
// or the prepared values.

import type { AnalyticDistribution } from '@odoo/addon-analytic';
import type { DomainLeaf } from '@odoo/addon-project';

import { PICKING_ENTRY_CATEGORY } from './analytic-line';

/**
 * `_get_valid_moves_domain` (:27-28): only the moves whose picking is linked
 * to a project. A fresh array is returned so a caller cannot mutate shared
 * state.
 */
export function getValidMovesDomain(): DomainLeaf[] {
  return [{ field: 'picking_id.project_id', operator: '!=', value: false }];
}

/** An ORed domain, the shape of Odoo's `Domain.OR([...])`. */
export interface DomainOr {
  readonly op: 'or';
  readonly operands: readonly (readonly DomainLeaf[])[];
}

/**
 * The domain of `_create_analytic_move` (:13): a move without a picking, or a
 * move whose picking has a project.
 */
export function getAnalyticMoveDomain(): DomainOr {
  return {
    op: 'or',
    operands: [[{ field: 'picking_id', operator: '=', value: false }], getValidMovesDomain()],
  };
}

/** One stock.move projected to the values the analytic-move filter reads. */
export interface AnalyticMoveRef {
  /** `picking_type_id.analytic_costs`. */
  readonly analyticCosts: boolean;
  /** `picking_id`; null when the many2one is empty. */
  readonly pickingId: bigint | null;
  /** `picking_id.project_id`; null when the picking has no project. */
  readonly pickingProjectId: bigint | null;
}

/**
 * The move passes the `_create_analytic_move` filters (:12-13): its picking
 * type asks for analytic costs, and its picking either is empty or is linked to
 * a project. Odoo's `Domain.OR([[('picking_id', '=', False)],
 * [('picking_id.project_id', '!=', False)]])` evaluates exactly like this.
 */
export function shouldCreateAnalyticMove(move: AnalyticMoveRef): boolean {
  if (!move.analyticCosts) return false;
  return move.pickingId === null || move.pickingProjectId !== null;
}

/**
 * `_create_analytic_move` (:12-14): the moves kept by the analytic-costs
 * filter and the OR domain, in their original order.
 */
export function selectMovesForAnalyticCreation<T extends AnalyticMoveRef>(
  moves: readonly T[],
): T[] {
  return moves.filter((move) => shouldCreateAnalyticMove(move));
}

/**
 * `_get_analytic_distribution` (:16-18): the project distribution wins, else
 * the move's own (the super result). Python treats an empty dict as falsy, so
 * an empty project distribution falls back too.
 */
export function getAnalyticDistribution(
  projectDistribution: AnalyticDistribution | null | undefined,
  moveDistribution: AnalyticDistribution | null | undefined,
): AnalyticDistribution {
  if (projectDistribution && Object.keys(projectDistribution).length > 0) {
    return projectDistribution;
  }
  return moveDistribution ?? {};
}

/**
 * `_prepare_analytic_line_values` (:20-25): the base values, renamed after
 * the picking and categorized as a picking entry when the move has a picking.
 * `pickingName` is null when `self.picking_id` is empty. The base record is
 * not mutated; a fresh object is returned.
 */
export function prepareAnalyticLineValues(
  baseValues: Readonly<Record<string, unknown>>,
  pickingName: string | null,
): Record<string, unknown> {
  if (pickingName === null) return { ...baseValues };
  return { ...baseValues, name: pickingName, category: PICKING_ENTRY_CATEGORY };
}

/** One mandatory analytic plan, as `_get_mandatory_plans` returns it. */
export interface MandatoryAnalyticPlan {
  /** `plan['name']`. */
  readonly name: string;
  /** `plan['column_name']`: the project field holding the plan's account. */
  readonly columnName: string;
}

/** A project projected to its analytic plan columns (ids or empty). */
export type ProjectPlanValues = Readonly<Record<string, bigint | null | undefined>>;

/**
 * `_prepare_analytic_lines` list comprehension (:36): the names of the
 * mandatory plans whose column is empty on the project. An empty many2one is
 * falsy in Python; a null or 0 id is falsy here.
 */
export function findMissingMandatoryPlanNames(
  project: ProjectPlanValues,
  mandatoryPlans: readonly MandatoryAnalyticPlan[],
): string[] {
  return mandatoryPlans.filter((plan) => !project[plan.columnName]).map((plan) => plan.name);
}

/** One stock.move projected to the values the mandatory-plan check reads. */
export interface PickingMandatoryPlansInput {
  /** Whether `_prepare_analytic_lines` returned values (the `if res` guard). */
  readonly hasAnalyticLineValues: boolean;
  /** `self.picking_id`; null when the many2one is empty. */
  readonly pickingId: bigint | null;
  /** `self.picking_id.project_id` plan columns. */
  readonly project: ProjectPlanValues;
  /** `project._get_mandatory_plans(company, 'stock_picking')`. */
  readonly mandatoryPlans: readonly MandatoryAnalyticPlan[];
}

/**
 * `_prepare_analytic_lines` guard (:32-37): the mandatory plans are only
 * checked when lines were prepared and the move has a picking. Returns the
 * missing plan names; the caller raises the ValidationError.
 */
export function checkPickingMandatoryPlans(input: PickingMandatoryPlansInput): string[] {
  if (!input.hasAnalyticLineValues || input.pickingId === null) return [];
  return findMissingMandatoryPlanNames(input.project, input.mandatoryPlans);
}

/** The untranslated ValidationError message (:39). */
export const MANDATORY_ANALYTIC_PLANS_ERROR =
  "'%(missing_plan_names)s' analytic plan(s) required on the project '%(project_name)s' linked to the stock picking.";

/**
 * Python's repr of a list of strings, which is what `%s` of a list renders in
 * the error message. Simple plan names are single-quoted; a name containing a
 * single quote (and no double quote) is double-quoted like Python does.
 */
export function pythonListRepr(values: readonly string[]): string {
  return `[${values.map(pythonStringRepr).join(', ')}]`;
}

function pythonStringRepr(value: string): string {
  const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
    .replaceAll(quote, `\\${quote}`);
  return `${quote}${escaped}${quote}`;
}

/**
 * The translated message of the ValidationError (:38-42). `template` is the
 * caller's translation of :39; the plan names are rendered like Python's
 * `%s` of a list and the project name is substituted as-is.
 */
export function formatMandatoryPlansError(
  missingPlanNames: readonly string[],
  projectName: string,
  template: string = MANDATORY_ANALYTIC_PLANS_ERROR,
): string {
  return template
    .replace('%(missing_plan_names)s', pythonListRepr(missingPlanNames))
    .replace('%(project_name)s', projectName);
}
