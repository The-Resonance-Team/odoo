// Pure computes of Odoo 20 hr.employee's skill fields.
// Source: odoo-old/addons/hr_skills/models/hr_employee.py (pinned
// 67611077d3ee):
//   _compute_current_employee_skill_ids :27-31
//   _compute_skill_ids                  :33-36
//   _compute_certification_ids          :38-41
//   _compute_display_certification_page :43-44
// Searches, reads and record assignment stay in the caller.

/**
 * `_compute_current_employee_skill_ids` (:27-31): the employee's entry of
 * `get_current_skills_by_employee`. The Odoo defaultdict materializes an empty
 * recordset on read; a missing entry reads as empty here.
 */
export function computeCurrentEmployeeSkillIds(
  currentSkillsByEmployee: ReadonlyMap<bigint, readonly bigint[]>,
  employeeId: bigint,
): readonly bigint[] {
  return currentSkillsByEmployee.get(employeeId) ?? [];
}

/**
 * `_compute_skill_ids` (:33-36): `employee_skill_ids.skill_id`. A many2one
 * read over several records is a recordset union without duplicates, in first
 * occurrence order (odoo/orm/fields_relational.py:357-361).
 */
export function computeSkillIds(employeeSkills: readonly { readonly skillId: bigint }[]): bigint[] {
  const ids: bigint[] = [];
  for (const skill of employeeSkills) {
    if (!ids.includes(skill.skillId)) ids.push(skill.skillId);
  }
  return ids;
}

/** `_compute_certification_ids` (:38-41): `employee_skill_ids.filtered('is_certification')`. */
export function computeCertificationIds(
  employeeSkills: readonly { readonly id: bigint; readonly isCertification: boolean }[],
): bigint[] {
  return employeeSkills.filter((skill) => skill.isCertification).map((skill) => skill.id);
}

/**
 * `_compute_display_certification_page` (:43-44):
 * `bool(hr.skill.type.search_count([('is_certification', '=', True)], limit=1))`.
 * The count is capped at one by the limit, so any positive count shows the page.
 */
export function computeDisplayCertificationPage(certificationTypeCount: number): boolean {
  return certificationTypeCount > 0;
}
