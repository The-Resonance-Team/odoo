// Pure port of Odoo 20 project_mrp_account mrp.production extension.
// Source: odoo-old/addons/project_mrp_account/models/mrp_production.py
// (pinned 67611077d3ee)
//   _compute_has_analytic_account :12-17
//   action_view_analytic_accounts :19-27
//   write                         :29-36
//   _validate_analytic_distribution :39-56
//   action_confirm                :58-60
// The ORM, window action opening, sudo, plan lookup and ValidationError raise
// stay in the caller.

import type { DomainLeaf } from '@odoo/addon-project';

/**
 * `_compute_has_analytic_account` (mrp_production.py:14-17): a production has
 * an analytic account when its project resolves to at least one analytic
 * account (`bool(p._get_analytic_accounts())`).
 */
export function computeHasAnalyticAccount(analyticAccountCount: number): boolean {
  return analyticAccountCount > 0;
}

export interface AnalyticAccountsActionInput {
  /** The analytic account ids returned by `project_id._get_analytic_accounts()`. */
  readonly analyticAccountIds: readonly bigint[];
  /** The translated action name; Odoo uses `_('Analytic Accounts')`. */
  readonly name: string;
}

export interface AnalyticAccountsActionValues {
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'account.analytic.account';
  readonly domain: readonly DomainLeaf[];
  readonly name: string;
  readonly view_mode: 'list,form';
}

/**
 * `action_view_analytic_accounts` (mrp_production.py:19-27): the window action
 * showing the project's analytic accounts. `ensure_one()` and the action
 * opening stay in the caller.
 */
export function buildAnalyticAccountsAction(
  input: AnalyticAccountsActionInput,
): AnalyticAccountsActionValues {
  return {
    type: 'ir.actions.act_window',
    res_model: 'account.analytic.account',
    domain: [{ field: 'id', operator: 'in', value: [...input.analyticAccountIds] }],
    name: input.name,
    view_mode: 'list,form',
  };
}

/**
 * `write` (mrp_production.py:32-35): changing the project on a non-draft
 * production forces analytic moves and workorder analytic entries to be
 * recomputed.
 */
export function shouldRecomputeAnalyticOnProjectWrite(
  changesProjectId: boolean,
  state: string,
): boolean {
  return changesProjectId && state !== 'draft';
}

/** The plan fields `_validate_analytic_distribution` reads (:45-48). */
export interface RelevantPlan {
  readonly name: string;
  readonly applicability: string;
  readonly columnName: string;
}

/**
 * `_validate_analytic_distribution` (mrp_production.py:41-56): the names of
 * relevant plans that are mandatory but have no value on the project's plan
 * column. Odoo raises a `ValidationError` when the result is not empty; the
 * caller owns the error.
 */
export function findMissingMandatoryPlanNames(
  plans: readonly RelevantPlan[],
  projectPlanValueByColumn: Readonly<Record<string, unknown>>,
): string[] {
  return plans
    .filter(
      (plan) =>
        plan.applicability === 'mandatory' && !projectPlanValueByColumn[plan.columnName],
    )
    .map((plan) => plan.name);
}

/** `action_confirm` (mrp_production.py:58-60) validates before confirming. */
export function shouldValidateAnalyticDistributionOnConfirm(): boolean {
  return true;
}
