/**
 * Portal timesheet visibility, ported from Odoo 20 `website_timesheet`.
 *
 * Reference: `addons/website_timesheet/models/account_analytic_line.py` in the
 * pinned checkout 67611077d3ee.
 */

/**
 * The XML id the addon resolves: `env.ref("hr_timesheet.portal_timesheets",
 * raise_if_not_found=False)` (`website_timesheet/models/account_analytic_line.py:12`).
 *
 * It names the `portal.entry` card that controls timesheet information in the
 * portal (`addons/hr_timesheet/data/portal_entry_data.xml:3`).
 */
export const PORTAL_TIMESHEETS_XML_ID = 'hr_timesheet.portal_timesheets';

/**
 * A resolved `portal.entry` record, reduced to the field the decision reads.
 *
 * `show_in_portal` is a Boolean with default True
 * (`addons/portal/models/portal_entry.py:16`). The database column is nullable
 * (`packages/pkg-db/prisma/models/portal/portal.prisma`), and the Odoo ORM reads
 * a NULL Boolean as false, hence `null` is allowed here.
 */
export interface PortalTimesheetEntry {
  showInPortal: boolean | null;
}

/**
 * Port of `account.analytic.line._show_portal_timesheets`
 * (`website_timesheet/models/account_analytic_line.py:7-13`):
 *
 * ```python
 * entry = self.env.ref("hr_timesheet.portal_timesheets", raise_if_not_found=False)
 * return bool(entry and entry.show_in_portal)
 * ```
 *
 * The XML id lookup is the caller's: pass the resolved entry, or `null` when
 * the id does not exist (`raise_if_not_found=False` returns an empty recordset,
 * which is falsy). A missing entry therefore hides timesheet information, and
 * an existing entry shows it only when `show_in_portal` is true.
 *
 * This overrides the `hr_timesheet` default, which always returns true
 * (`addons/hr_timesheet/models/account_analytic_line.py:535-540`). The
 * non-stored `project.task.show_portal_timesheets` field defaults to this
 * method's value (`addons/hr_timesheet/models/project_task.py:63`).
 */
export function showPortalTimesheets(entry: PortalTimesheetEntry | null): boolean {
  return Boolean(entry && entry.showInPortal);
}
