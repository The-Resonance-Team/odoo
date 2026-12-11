// Pure part of the Odoo 20 resource.resource extension.
// Source: odoo-old/addons/hr_skills/models/resource_resource.py (pinned
// 67611077d3ee):9
//   employee_skill_ids = fields.One2many(related='employee_id.employee_skill_ids')

/**
 * `resource.employee_skill_ids` (:9): related through
 * `employee_id.employee_skill_ids`. Odoo resolves a related chain one field at
 * a time and keeps only the first record of every intermediate relational
 * value (`value[name][:1]`, odoo/orm/fields.py:759-762), so a resource sees the
 * skills of its first employee (`hr.employee._order = "name, id"`, with
 * active_test off on the one2many) and none without an employee. The final
 * one2many read deduplicates ids.
 *
 * `employeesSkillIds` holds the skill ids of the resource's employees in that
 * order. The one2many domain `[('skill_type_id.active', '=', True)]` is ANDed
 * into the final read (odoo/orm/fields_relational.py:1007), so archived skill
 * types are hidden on the resource too; the ids passed here are already
 * filtered by that read. Odoo test: addons/hr_skills/tests/test_resource.py:8-49
 * asserts the resource value equals the employee's.
 */
export function computeResourceEmployeeSkillIds(
  employeesSkillIds: readonly (readonly bigint[])[],
): readonly bigint[] {
  return [...new Set(employeesSkillIds[0] ?? [])];
}
