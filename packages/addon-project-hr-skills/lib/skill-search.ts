// The task skills search filter of Odoo 20 project_hr_skills.
// Source: odoo-old/addons/project_hr_skills/views/project_task_views.xml:9
// (pinned 67611077d3ee):
//   <field name="user_skill_ids" string="Skills"
//          filter_domain="['|', ('user_ids', '=', False), ('user_skill_ids', 'ilike', self)]"/>

/** One search domain leaf: `[field, operator, value]`. */
export type SkillSearchLeaf = readonly [field: string, operator: string, value: string | boolean];

/** The union domain the skills filter builds. */
export type SkillSearchDomain = readonly ['|', SkillSearchLeaf, SkillSearchLeaf];

/** The `project.task` search field the filter is attached to. */
export const TASK_USER_SKILL_SEARCH_FIELD = 'user_skill_ids';

/** The label of that search field. */
export const TASK_USER_SKILL_SEARCH_LABEL = 'Skills';

/**
 * The `filter_domain` of the task skills search field: a task matches when it
 * has no assignee, or when any assignee skill matches the entered text
 * case-insensitively (`ilike`). `value` is the search input (`self` in the
 * XML); applying the domain only for a non-empty input is the search view's
 * job and is not ported.
 */
export function searchTaskUserSkillDomain(value: string): SkillSearchDomain {
  return ['|', ['user_ids', '=', false], ['user_skill_ids', 'ilike', value]];
}
