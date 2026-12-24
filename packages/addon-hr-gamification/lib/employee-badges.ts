// Pure ports of the hr_gamification extensions of hr.employee and
// hr.employee.public.
// Source: odoo-old/addons/hr_gamification/models/hr_employee.py (pinned
// 67611077d3ee)
//   goal_ids / _compute_employee_goals          :9-10, 21-27
//   badge_ids / has_badges / direct_badge_ids   :11-19
//   _compute_employee_badges                   :29-38
// Source: odoo-old/addons/hr_gamification/models/hr_employee_public.py
//   badge_ids / has_badges / computes          :7-14
// The searches, recordset assignment and the _compute_from_employee copy are
// the caller's.

import type { OdooDomain } from './domain';

/**
 * `_compute_employee_goals` (:21-27): the HR goals of the employee's user.
 * An empty user_id is False in the domain, as `employee.user_id.id` is.
 */
export function getEmployeeGoalDomain(userId: number | null): OdooDomain {
  return [
    ['user_id', '=', userId ?? false],
    ['challenge_id.challenge_category', '=', 'hr'],
  ];
}

export interface EmployeeBadgeDomainValues {
  /** `employee.ids`. */
  readonly employeeIds: readonly number[];
  /** `employee.user_id.ids`. */
  readonly userIds: readonly number[];
}

/** The search domain of `_compute_employee_badges` (:32-36). */
export function getEmployeeBadgeDomain(values: EmployeeBadgeDomainValues): OdooDomain {
  return [
    '|',
    ['employee_id', 'in', values.employeeIds],
    '&',
    ['employee_id', '=', false],
    ['user_id', 'in', values.userIds],
  ];
}

export interface EmployeeBadgeValues {
  /** The searched badge user ids, assigned to `badge_ids`. */
  readonly badgeIds: readonly number[];
  /** `bool(badge_ids)`, assigned to `has_badges`. */
  readonly hasBadges: boolean;
}

/**
 * The value decision of `_compute_employee_badges` (:37-38). The
 * hr.employee.public computes copy the same-named fields from the employee
 * with hr's `_compute_from_employee` (hr_employee_public.py:10-14), so they
 * share this helper; the copy itself is the caller's.
 */
export function computeEmployeeBadges(badgeIds: readonly number[]): EmployeeBadgeValues {
  return { badgeIds: [...badgeIds], hasBadges: badgeIds.length > 0 };
}
