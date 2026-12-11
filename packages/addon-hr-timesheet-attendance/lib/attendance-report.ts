// Pure port of the hr_timesheet_attendance report read group.
// Source: odoo-old/addons/hr_timesheet_attendance/report/
// hr_timesheet_attendance_report.py (pinned 67611077d3ee):73-77.
// The SQL view and the base read group stay in the caller.

/**
 * `formatted_read_group` (:73-77): without an explicit order, the order is
 * the groupby specs joined in order, with a `date:` spec sorted descending.
 * Returns null when Odoo passes no order (no groupby spec).
 */
export function formatReadGroupOrder(
  groupby: readonly string[],
  order?: string | null,
): string | null {
  if (!order && groupby.length > 0) {
    return groupby.map((spec) => (spec.startsWith('date:') ? `${spec} DESC` : spec)).join(', ');
  }
  return order ?? null;
}
