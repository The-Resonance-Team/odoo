import { describe, expect, test } from 'bun:test';

import { isLeaveAttendanceReportBlacklisted } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays_attendance/models/ir_ui_menu.py:9-16.
// No Odoo test in this addon asserts the menu blacklist.

describe('isLeaveAttendanceReportBlacklisted (_load_menus_blacklist, :9-16)', () => {
  test('both groups keep the report menu', () => {
    expect(
      isLeaveAttendanceReportBlacklisted({ hasAttendanceManager: true, hasHolidaysUser: true }),
    ).toBe(false);
  });

  test('a missing group hides it', () => {
    expect(
      isLeaveAttendanceReportBlacklisted({ hasAttendanceManager: true, hasHolidaysUser: false }),
    ).toBe(true);
    expect(
      isLeaveAttendanceReportBlacklisted({ hasAttendanceManager: false, hasHolidaysUser: true }),
    ).toBe(true);
    expect(
      isLeaveAttendanceReportBlacklisted({ hasAttendanceManager: false, hasHolidaysUser: false }),
    ).toBe(true);
  });
});
