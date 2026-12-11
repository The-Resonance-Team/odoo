// Pure parts of Odoo 20 hr.employee.skill.
// Source: odoo-old/addons/hr_skills/models/hr_employee_skill.py (pinned
// 67611077d3ee):
//   _linked_field_name            :15-16
//   get_current_skills_by_employee :18-33
// The recordset operations are replayed on plain rows: the caller supplies the
// employee skills in hr.employee.skill order and the context date.

import type { CalendarDate } from '@odoo/addon-hr';

/**
 * One hr.employee.skill row as the current-skills compute reads it.
 * `validTo` null is Odoo's empty value (False).
 */
export interface EmployeeSkillRef {
  readonly id: bigint;
  readonly employeeId: bigint;
  readonly skillId: bigint;
  /** `skill_type_id.is_certification` of the row's skill. */
  readonly skillTypeIsCertification: boolean;
  readonly validTo: CalendarDate | null;
}

/**
 * `get_current_skills_by_employee` (:18-33): for each (employee, skill) group,
 * keep the rows whose validity is open or ends today or later. A certification
 * with no such row contributes instead the expired rows sharing the latest
 * `valid_to`, so an employee keeps at most one representative of an expired
 * certification per skill. The result is the recordset per employee (`+=`
 * concatenation, no deduplication); a missing employee reads as empty.
 *
 * `today` is `fields.Date.context_today(self)` in the record timezone. Rows
 * arrive in `self` order (`hr.employee.skill._order = "skill_type_id,
 * skill_level_id desc"`), which fixes the group order and the per-group order.
 */
export function getCurrentSkillsByEmployee(
  employeeSkills: readonly EmployeeSkillRef[],
  today: CalendarDate,
): Map<bigint, bigint[]> {
  const groups = new Map<string, EmployeeSkillRef[]>();
  for (const skill of employeeSkills) {
    const key = `${skill.employeeId}|${skill.skillId}`;
    const group = groups.get(key);
    if (group) group.push(skill);
    else groups.set(key, [skill]);
  }

  const result = new Map<bigint, bigint[]>();
  const append = (employeeId: bigint, ids: readonly bigint[]): void => {
    const current = result.get(employeeId);
    if (current) current.push(...ids);
    else result.set(employeeId, [...ids]);
  };

  for (const group of groups.values()) {
    const employeeId = group[0]?.employeeId;
    if (employeeId === undefined) continue;
    const valid = group.filter((skill) => skill.validTo === null || skill.validTo >= today);
    const isCertification = group[0]?.skillTypeIsCertification ?? false;
    if (isCertification && valid.length === 0) {
      // A null valid_to is always "valid", so every expired row has a stop date.
      const stopDates = group.flatMap((skill) => (skill.validTo === null ? [] : [skill.validTo]));
      const maxValidTo = stopDates.reduce((max, value) => (value > max ? value : max));
      append(
        employeeId,
        group.filter((skill) => skill.validTo === maxValidTo).map((skill) => skill.id),
      );
      continue;
    }
    append(
      employeeId,
      valid.map((skill) => skill.id),
    );
  }
  return result;
}
