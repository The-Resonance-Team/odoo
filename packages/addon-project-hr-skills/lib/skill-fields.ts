// The skill fields Odoo 20 project_hr_skills adds to existing models.
// Source: odoo-old/addons/project_hr_skills/models/project_task.py:9,
// models/res_users.py:7 and report/report_project_task_user.py:9 (pinned
// 67611077d3ee). The fields themselves are ORM storage; this module keeps the
// declarative field list and the related path each field reads.

/** The comodel of every skill link: Odoo 20 `hr.employee.skill`. */
export const HR_EMPLOYEE_SKILL_MODEL = 'hr.employee.skill';

/** One related one2many field contributed by project_hr_skills. */
export interface RelatedSkillField {
  /** The extended model. */
  readonly model: string;
  /** The field name on that model. */
  readonly name: string;
  readonly type: 'one2many';
  /** The comodel, always `hr.employee.skill`. */
  readonly comodel: typeof HR_EMPLOYEE_SKILL_MODEL;
  /** The related path, dot separated, as written in the Odoo field. */
  readonly related: string;
  /** The field label when the Odoo field sets one. */
  readonly string?: string;
}

/** `project.task.user_skill_ids` (models/project_task.py:9). */
export const PROJECT_TASK_USER_SKILL_FIELD: RelatedSkillField = {
  model: 'project.task',
  name: 'user_skill_ids',
  type: 'one2many',
  comodel: HR_EMPLOYEE_SKILL_MODEL,
  related: 'user_ids.employee_skill_ids',
};

/** `res.users.employee_skill_ids` (models/res_users.py:7). */
export const RES_USERS_EMPLOYEE_SKILL_FIELD: RelatedSkillField = {
  model: 'res.users',
  name: 'employee_skill_ids',
  type: 'one2many',
  comodel: HR_EMPLOYEE_SKILL_MODEL,
  related: 'employee_id.employee_skill_ids',
};

/** `report.project.task.user.user_skill_ids` (report/report_project_task_user.py:9). */
export const REPORT_PROJECT_TASK_USER_SKILL_FIELD: RelatedSkillField = {
  model: 'report.project.task.user',
  name: 'user_skill_ids',
  type: 'one2many',
  comodel: HR_EMPLOYEE_SKILL_MODEL,
  related: 'user_ids.employee_skill_ids',
  string: 'Skills',
};

/** Every field the addon contributes, in source order: task, users, report. */
export const SKILL_FIELD_EXTENSIONS: readonly RelatedSkillField[] = [
  PROJECT_TASK_USER_SKILL_FIELD,
  RES_USERS_EMPLOYEE_SKILL_FIELD,
  REPORT_PROJECT_TASK_USER_SKILL_FIELD,
];

/**
 * The related path segments, Odoo's `related.split('.')`
 * (`setup_related`, odoo/orm/fields.py:649), resolved left to right.
 */
export function relatedSkillPath(field: RelatedSkillField): string[] {
  return field.related.split('.');
}
