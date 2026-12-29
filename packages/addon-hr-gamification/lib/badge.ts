// Pure ports of the hr_gamification extensions of gamification.badge.
// Source: odoo-old/addons/hr_gamification/models/gamification.py (pinned
// 67611077d3ee)
//   granted_employees_count / _compute_granted_employees_count :62-73
//   get_granted_employees                                      :75-83
// The read group, mapped recordset and action execution stay with the caller.

import type { WindowAction } from './badge-user';

/**
 * `_compute_granted_employees_count` (:64-73): each badge gets the number of
 * badge users with an employee from the read group, 0 when absent. Odoo keys
 * the read group by the badge's `_origin`: pass the origin id per badge, or
 * null for a new badge with no origin, which always gets 0.
 */
export function computeGrantedEmployeesCount(
  badgeOriginIds: readonly (number | null)[],
  countsByBadgeId: Readonly<Record<number, number>>,
): number[] {
  return badgeOriginIds.map((badgeId) => (badgeId === null ? 0 : (countsByBadgeId[badgeId] ?? 0)));
}

/**
 * `self.mapped('owner_ids.employee_id').ids` (:76): a recordset union, so
 * empty employees are dropped and duplicates keep their first occurrence.
 */
export function collectOwnerEmployeeIds(ownerEmployeeIds: readonly (number | null)[]): number[] {
  const seen = new Set<number>();
  const result: number[] = [];
  for (const employeeId of ownerEmployeeIds) {
    if (employeeId === null || seen.has(employeeId)) continue;
    seen.add(employeeId);
    result.push(employeeId);
  }
  return result;
}

/** `get_granted_employees` (:75-83), as the action dictionary it returns. */
export function buildGrantedEmployeesAction(employeeIds: readonly number[]): WindowAction {
  return {
    type: 'ir.actions.act_window',
    name: 'Granted Employees',
    view_mode: 'kanban,list,form',
    res_model: 'hr.employee.public',
    domain: [['id', 'in', [...employeeIds]]],
  };
}
