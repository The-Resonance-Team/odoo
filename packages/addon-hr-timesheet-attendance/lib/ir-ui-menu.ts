// Pure port of the hr_timesheet_attendance menu extension.
// Source: odoo-old/addons/hr_timesheet_attendance/models/ir_ui_menu.py
// (pinned 67611077d3ee):10-17.
// The report itself is a SQL view (report/hr_timesheet_attendance_report_view.xml)
// over account_analytic_line and hr.attendance: out of scope.

/**
 * `_load_menus_blacklist` (:13-17): a user without the timesheet user group
 * loses the attendance report menu. Returns the resulting blacklist.
 */
export function loadMenusBlacklist(
  baseBlacklist: readonly bigint[],
  hasTimesheetUserGroup: boolean,
  attendanceReportMenuId: bigint | null,
): readonly bigint[] {
  if (hasTimesheetUserGroup || attendanceReportMenuId === null) return baseBlacklist;
  return [...baseBlacklist, attendanceReportMenuId];
}
