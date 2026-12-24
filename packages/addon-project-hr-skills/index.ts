// Public entry point: pure ports of Odoo 20 project_hr_skills. Implementation
// lives in lib/ and is private (packages/README.md). Views, security, i18n and
// ORM storage are not ported; docs/diff/project_hr_skills.md maps every item to
// ported or out of scope.

export type { RelatedSkillField } from './lib/skill-fields';

export {
  HR_EMPLOYEE_SKILL_MODEL,
  PROJECT_TASK_USER_SKILL_FIELD,
  REPORT_PROJECT_TASK_USER_SKILL_FIELD,
  RES_USERS_EMPLOYEE_SKILL_FIELD,
  SKILL_FIELD_EXTENSIONS,
  relatedSkillPath,
} from './lib/skill-fields';

export { readRelatedOneToManyIds } from './lib/related-values';

export type { SkillSearchDomain, SkillSearchLeaf } from './lib/skill-search';

export {
  TASK_USER_SKILL_SEARCH_FIELD,
  TASK_USER_SKILL_SEARCH_LABEL,
  searchTaskUserSkillDomain,
} from './lib/skill-search';
