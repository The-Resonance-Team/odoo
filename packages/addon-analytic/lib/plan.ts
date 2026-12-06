// Pure port of Odoo 20 analytic plan-column naming.
// Source: odoo-old/addons/analytic/models/analytic_plan.py:113-119:
//   _strict_column_name: 'account_id' for the project root plan, else
//   'x_plan<id>_id'; _column_name delegates to the root plan.
// Odoo creates these columns at runtime; the rewrite keeps a fixed schema, so
// this is only the naming rule a reader or adapter needs (ADR 0015).

import type { AnalyticAccountRef } from './distribution';

/**
 * `_strict_column_name` (analytic_plan.py:113-116): the project root plan is
 * stored in `account_id`; every other root plan in `x_plan<id>_id`.
 */
export function planColumnName(planId: bigint, projectPlanId: bigint): string {
  return planId === projectPlanId ? 'account_id' : `x_plan${planId}_id`;
}

/**
 * `account.plan_id._column_name()` (analytic_plan.py:118-119,
 * analytic_account.py:38-48): the account's root plan decides which field on a
 * line is meaningful.
 */
export function accountColumnName(account: AnalyticAccountRef, projectPlanId: bigint): string {
  return planColumnName(account.rootPlanId ?? account.planId, projectPlanId);
}
