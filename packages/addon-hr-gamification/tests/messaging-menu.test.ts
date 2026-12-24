import { describe, expect, test } from 'bun:test';
import {
  EMPLOYEE_SEARCH_FIELDS,
  buildEmployeeBadgeAction,
  getEmployeeSearchDomain,
  selectEmployeeId,
  shouldOpenEmployeeBadgeView,
} from '@odoo/addon-hr-gamification';

// Odoo 20 source:
// odoo-old/addons/hr_gamification/static/src/messaging_menu_patch.js (pinned
// 67611077d3ee) and static/tests/messaging_menu_patch.test.js.

describe('onClickMessage (:15-21)', () => {
  test('a badge user notification opens the employee view', () => {
    expect(shouldOpenEmployeeBadgeView('gamification.badge.user')).toBe(true);
  });

  test('other threads keep the base behavior', () => {
    expect(shouldOpenEmployeeBadgeView('mail.channel')).toBe(false);
    expect(shouldOpenEmployeeBadgeView(null)).toBe(false);
    expect(shouldOpenEmployeeBadgeView(undefined)).toBe(false);
  });
});

describe('openEmployeeView (:28-56)', () => {
  // Odoo case: static/tests/messaging_menu_patch.test.js
  // "badge notification opens employee form".
  test('the employee search is the current user in the active company', () => {
    expect(getEmployeeSearchDomain({ userId: 7, companyId: 2 })).toEqual([
      ['user_id', '=', 7],
      ['company_id', 'in', 2],
    ]);
  });

  test('the searched field is id', () => {
    expect(EMPLOYEE_SEARCH_FIELDS).toEqual(['id']);
  });

  test('the first employee is selected, none otherwise', () => {
    expect(selectEmployeeId([{ id: 10 }])).toBe(10);
    expect(selectEmployeeId([{ id: 10 }, { id: 11 }])).toBe(10);
    expect(selectEmployeeId([])).toBeNull();
  });

  test('the action opens the public employee form with the badges context', () => {
    expect(buildEmployeeBadgeAction({ employeeId: 10, badgeUserId: 7 })).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'hr.employee.public',
      res_id: 10,
      views: [[false, 'form']],
      target: 'current',
      context: { open_badges_tab: true, user_badge_id: 7 },
    });
  });
});
