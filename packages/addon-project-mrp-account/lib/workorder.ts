// Pure port of Odoo 20 project_mrp_account mrp.workorder extension.
// Source: odoo-old/addons/project_mrp_account/models/mrp_workorder.py
// (pinned 67611077d3ee)
//   _create_or_update_analytic_entry_for_record :10-16
// The super() call, _perform_analytic_distribution and the line create stay
// in the caller.

/**
 * `_create_or_update_analytic_entry_for_record` (mrp_workorder.py:12-14):
 * the MO analytic distribution comes from the production project only when the
 * project exists and the production picking type has analytic costs enabled;
 * otherwise an empty distribution is used.
 */
export function selectWorkorderAnalyticDistribution<T>(
  projectDistribution: T | null | undefined,
  hasProject: boolean,
  analyticCostsEnabled: boolean,
): T | {} {
  if (hasProject && analyticCostsEnabled) {
    return projectDistribution ?? {};
  }
  return {};
}

/**
 * The workorder MO line is posted only when _perform_analytic_distribution
 * produced line values (mrp_workorder.py:15-16).
 */
export function shouldCreateMoAnalyticLines(
  moAnalyticLineVals: readonly unknown[],
): boolean {
  return moAnalyticLineVals.length > 0;
}
