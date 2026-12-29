import { describe, expect, test } from 'bun:test';
import {
  computeEmployeeBadges,
  getEmployeeBadgeDomain,
  getEmployeeGoalDomain,
} from '@odoo/addon-hr-gamification';

// Odoo 20 source: odoo-old/addons/hr_gamification/models/hr_employee.py and
// hr_employee_public.py (pinned 67611077d3ee).

describe('_compute_employee_goals (:21-27)', () => {
  test('the domain selects the user HR goals', () => {
    expect(getEmployeeGoalDomain(7)).toEqual([
      ['user_id', '=', 7],
      ['challenge_id.challenge_category', '=', 'hr'],
    ]);
  });

  test('an employee without user searches False', () => {
    expect(getEmployeeGoalDomain(null)).toEqual([
      ['user_id', '=', false],
      ['challenge_id.challenge_category', '=', 'hr'],
    ]);
  });
});

describe('_compute_employee_badges (:29-38)', () => {
  test('the domain is the direct employee OR the user without employee', () => {
    expect(getEmployeeBadgeDomain({ employeeIds: [1, 2], userIds: [3] })).toEqual([
      '|',
      ['employee_id', 'in', [1, 2]],
      '&',
      ['employee_id', '=', false],
      ['user_id', 'in', [3]],
    ]);
  });

  test('has_badges is the recordset boolean', () => {
    expect(computeEmployeeBadges([4, 5])).toEqual({ badgeIds: [4, 5], hasBadges: true });
    expect(computeEmployeeBadges([])).toEqual({ badgeIds: [], hasBadges: false });
  });

  test('the badge ids are copied, not aliased', () => {
    const badgeIds = [1, 2];
    expect(computeEmployeeBadges(badgeIds).badgeIds).not.toBe(badgeIds);
  });
});
