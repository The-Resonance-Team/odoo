// Pure port of Odoo 20 mrp.workcenter checks.
// Source: odoo-old/addons/mrp/models/mrp_workcenter.py:96-100.

/**
 * _check_alternative_workcenter (mrp_workcenter.py:96-100): a workcenter
 * cannot be its own alternative. The caller raises ValidationError.
 */
export function isOwnAlternativeWorkcenter(
  workcenterId: bigint,
  alternativeWorkcenterIds: readonly bigint[],
): boolean {
  return alternativeWorkcenterIds.includes(workcenterId);
}
