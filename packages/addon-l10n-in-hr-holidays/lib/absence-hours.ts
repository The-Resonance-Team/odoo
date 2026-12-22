// Pure port of the Indian hook of the maximum absence check.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py:348-352
//   _get_max_allowed_absence_hours
// (pinned 67611077d3ee). The base hook is addon-hr-holidays behaviour; its
// result is the baseMaxHours input.

/**
 * `_get_max_allowed_absence_hours` (hr_leave.py:348-352): a sandwich leave type
 * allows at least the hours it already requests, never less than the base
 * maximum.
 */
export function maxAllowedAbsenceHours(
  baseMaxHours: number,
  isSandwichLeave: boolean,
  numberOfHours: number,
): number {
  if (isSandwichLeave) {
    return Math.max(baseMaxHours, numberOfHours);
  }
  return baseMaxHours;
}
