// The active skill-type domain shared by hr.employee and hr.employee.public.
// Source: odoo-old/addons/hr_skills/models/hr_employee.py:19-20 and
// hr_employee_public.py:10-11 (pinned 67611077d3ee):
//   employee_skill_ids = fields.One2many(..., domain=[('skill_type_id.active', '=', True)])
// The one2many read is the caller's; this selects the visible rows.

/** One hr.employee.skill row as the one2many domain reads it. */
export interface SkillTypeActiveRef {
  readonly id: bigint;
  /** `skill_type_id.active`. */
  readonly skillTypeActive: boolean;
}

/**
 * Keeps the skills of active skill types, in hr.employee.skill order
 * (`_order = "skill_type_id, skill_level_id desc"`). The domain is evaluated on
 * read, so an archived type hides its skills without touching them.
 */
export function selectActiveSkillTypeSkillIds(skills: readonly SkillTypeActiveRef[]): bigint[] {
  return skills.filter((skill) => skill.skillTypeActive).map((skill) => skill.id);
}
