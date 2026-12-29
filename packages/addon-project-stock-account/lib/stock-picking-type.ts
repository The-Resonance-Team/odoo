// Pure port of Odoo 20 project_stock_account stock.picking.type extension.
// Source: odoo-old/addons/project_stock_account/models/stock_picking_type.py
// (pinned 67611077d3ee)
//   analytic_costs field          :9-15
//   _compute_analytic_costs       :17-20
// The stored field and its readonly=False inverse stay in the caller.

/** The `analytic_costs` default: a boolean field with no default is false. */
export const ANALYTIC_COSTS_DEFAULT = false;

/**
 * `_compute_analytic_costs` (:17-20): the compute depends on `code` but sets
 * the flag to False on every picking type, whatever the code is. Only that
 * constant result is pure; the field assignment is the caller's.
 */
export function computeAnalyticCosts(): boolean {
  return ANALYTIC_COSTS_DEFAULT;
}
