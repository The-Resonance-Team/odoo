// Pure port of Odoo 20 project_mrp_account stock.rule extension.
// Source: odoo-old/addons/project_mrp_account/models/stock_rule.py
// (pinned 67611077d3ee)
//   _prepare_mo_vals :11-15
// The super() call and the MO create stay in the caller.

/**
 * `_prepare_mo_vals` (stock_rule.py:11-15): propagate the project from the
 * procurement values onto the manufacturing order values when present.
 * Odoo checks truthiness (`values.get('project_id')`); a missing or falsy
 * project id leaves the values untouched.
 */
export function prepareMoValsProjectPatch(
  projectId: unknown,
): { readonly project_id?: unknown } {
  if (projectId) {
    return { project_id: projectId };
  }
  return {};
}
