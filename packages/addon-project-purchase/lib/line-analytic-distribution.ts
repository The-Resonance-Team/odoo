// Pure port of Odoo 20 project_purchase analytic distribution on purchase
// order lines. Source: odoo-old/addons/project_purchase/models/
// purchase_order_line.py (pinned 67611077d3ee)
//   _compute_analytic_distribution :9-29
// The super() compute that resolves analytic distribution models, the ORM
// browse of accounts and the stored write stay in the caller: the line's
// current distribution and the account catalogs are inputs.

import type { AnalyticDistribution } from '@odoo/addon-analytic/distribution';
import { parseDistributionAccountIds } from '@odoo/addon-analytic/distribution';

/** `@api.depends` of the compute (:9): the fields whose change re-runs it. */
export const PURCHASE_LINE_ANALYTIC_DEPENDS = [
  'product_id',
  'order_id.partner_id',
  'order_id.project_id',
] as const;

/** One analytic account and the root plan it belongs to (`root_plan_id`). */
export interface AnalyticAccountRootPlan {
  readonly id: bigint;
  readonly rootPlanId: bigint;
}

export interface ProjectLineScope {
  /** `line.display_type`: false or null on product lines, a string on notes/sections. */
  readonly displayType: string | false | null;
  /** `env.context.project_id`, resolved to an existing project, or null. */
  readonly contextProjectId: bigint | null;
  /** `line.order_id.project_id.id`, or null when the order has no project. */
  readonly orderProjectId: bigint | null;
}

/**
 * The line filter of `_compute_analytic_distribution` (:11-12): a product line
 * (not a note or section) with a project, from the context or from its order.
 * `ctx_project or line.order_id.project_id` is recordset truthiness, so the
 * caller resolves the context id to an existing project first.
 */
export function isProjectPurchaseLine(scope: ProjectLineScope): boolean {
  return !scope.displayType && (scope.contextProjectId ?? scope.orderProjectId) !== null;
}

/**
 * `_get_analytic_accounts().ids` (analytic/models/analytic_line.py:61-66):
 * the account of every plan column that is set, in plan order. The plan-column
 * lookup (`_get_plan_fnames`, :57-59) is the caller's; it passes the values.
 */
export function projectAnalyticAccountIds(
  planAccountIds: readonly (bigint | null | undefined)[],
): bigint[] {
  return planAccountIds.filter((id): id is bigint => id != null);
}

/**
 * `_get_distribution_key` and `_get_analytic_distribution`
 * (analytic_line.py:68-73): the project's account ids joined in plan order at
 * 100%, or `{}` without accounts.
 */
export function buildProjectAnalyticDistribution(
  accountIds: readonly bigint[],
): AnalyticDistribution {
  if (accountIds.length === 0) {
    return {};
  }
  return { [accountIds.join(',')]: 100 };
}

export interface PurchaseLineAnalyticDistributionInput {
  /** `line.analytic_distribution`; null or undefined for an empty JSON value. */
  readonly distribution: AnalyticDistribution | null | undefined;
  /** `project._get_analytic_accounts()` with each account's root plan, in plan order. */
  readonly projectAccounts: readonly AnalyticAccountRootPlan[];
  /**
   * Every account named by a distribution key with its root plan. An id
   * missing from the catalog has no root plan, like browsing a deleted id.
   */
  readonly catalog: readonly AnalyticAccountRootPlan[];
}

/**
 * `_compute_analytic_distribution` (:15-29) for one line: with a
 * distribution, append the project's accounts whose root plan the
 * distribution does not use yet, keeping every key's percentage; with an
 * empty one, use the project's own distribution. The caller filters lines
 * with `isProjectPurchaseLine` and computes the base distribution (:13).
 */
export function computePurchaseLineAnalyticDistribution(
  input: PurchaseLineAnalyticDistributionInput,
): AnalyticDistribution {
  const distribution = input.distribution ?? {};
  if (Object.keys(distribution).length === 0) {
    return buildProjectAnalyticDistribution(input.projectAccounts.map((account) => account.id));
  }
  const rootPlanByAccount = new Map(
    input.catalog.map((account): [bigint, bigint] => [account.id, account.rootPlanId]),
  );
  const appliedRootPlans = new Set<bigint>();
  for (const accountId of parseDistributionAccountIds(distribution)) {
    const rootPlanId = rootPlanByAccount.get(accountId);
    if (rootPlanId !== undefined) {
      appliedRootPlans.add(rootPlanId);
    }
  }
  const accountsToAdd = input.projectAccounts.filter(
    (account) => !appliedRootPlans.has(account.rootPlanId),
  );
  if (accountsToAdd.length === 0) {
    return { ...distribution };
  }
  const suffix = accountsToAdd.map((account) => account.id.toString()).join(',');
  const merged: Record<string, number> = {};
  for (const [key, percentage] of Object.entries(distribution)) {
    merged[`${key},${suffix}`] = percentage;
  }
  return merged;
}
