// Pure part of the hr_holidays_attendance ir.ui.menu extension.
// Source: odoo-old/addons/hr_holidays_attendance/models/ir_ui_menu.py:9-16
// (pinned 67611077d3ee). The super call, env.ref and the list append stay in
// the caller.

export interface MenuBlacklistValues {
  /** `user.has_group('hr_attendance.group_hr_attendance_manager')`. */
  readonly hasAttendanceManager: boolean;
  /** `user.has_group('hr_holidays.group_hr_holidays_user')`. */
  readonly hasHolidaysUser: boolean;
}

/**
 * `_load_menus_blacklist` (:9-16): the leave/attendance report menu is hidden
 * unless the user is both an attendance manager and a holidays user.
 */
export function isLeaveAttendanceReportBlacklisted(values: MenuBlacklistValues): boolean {
  return !(values.hasAttendanceManager && values.hasHolidaysUser);
}
