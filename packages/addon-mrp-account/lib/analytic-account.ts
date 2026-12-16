// Pure ports of Odoo 20 account.analytic.account counts in mrp_account.
// Source: odoo-old/addons/mrp_account/models/analytic_account.py:18-31.
// Window actions and the analytic line/applicability selections stay in the caller.

/** _compute_production_count (analytic_account.py:18-21). */
export function computeProductionCount(productionIds: readonly bigint[]): number {
  return productionIds.length;
}

/** _compute_bom_count (analytic_account.py:23-26). */
export function computeBomCount(bomIds: readonly bigint[]): number {
  return bomIds.length;
}

/**
 * _compute_workorder_count (analytic_account.py:28-31): the distinct union of
 * the workcenter workorders and the production workorders.
 */
export function computeWorkorderCount(
  workcenterOrderIds: readonly bigint[],
  productionWorkorderIds: readonly bigint[],
): number {
  return new Set([...workcenterOrderIds, ...productionWorkorderIds]).size;
}
