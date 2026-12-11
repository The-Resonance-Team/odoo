import { describe, expect, test } from 'bun:test';

import { loadMenusBlacklist } from '../index';

// Odoo 20 source: odoo-old/addons/hr_timesheet_attendance/models/ir_ui_menu.py:13-17.
// Odoo case: tests/test_timesheet_attendance.py exercises the report, not the
// menu, so the cases derive from the source.

describe('loadMenusBlacklist (_load_menus_blacklist, :13-17)', () => {
  test('a user without the timesheet group loses the report menu', () => {
    expect(loadMenusBlacklist([1n], false, 9n)).toEqual([1n, 9n]);
  });

  test('a timesheet user keeps it', () => {
    expect(loadMenusBlacklist([1n], true, 9n)).toEqual([1n]);
  });

  test('a missing menu is not appended', () => {
    expect(loadMenusBlacklist([], false, null)).toEqual([]);
  });
});
