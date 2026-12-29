// Pure port of Odoo 20 project_mrp_account stock.picking.type extension.
// Source: odoo-old/addons/project_mrp_account/models/stock_picking_type.py
// (pinned 67611077d3ee)
//   _compute_analytic_costs :12-17
// The depends/compute wiring and the super() call stay in the caller.

/**
 * `_compute_analytic_costs` (stock_picking_type.py:12-17): a manufacturing
 * operation forces analytic costs on; other codes keep the super value.
 */
export function computeAnalyticCosts(code: string, superValue: boolean): boolean {
  return code === 'mrp_operation' ? true : superValue;
}
