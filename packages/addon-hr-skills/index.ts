// Public entry point: pure ports of Odoo 20 hr.skill.type, hr.skill,
// hr.skill.level, hr.job.skill and the hr.job skill extension.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, views, data files and DML are not ported; docs/diff/hr-skills-master.md
// maps every method to ported, gap or out of scope.

export type {
  SkillCreateCommand,
  SkillTypeContent,
  SkillTypeCopyPlan,
  SkillTypeDisplayNameValues,
  SkillTypeLevelDefault,
  SkillTypeLevelOnchangePlan,
  SkillTypeOrder,
} from './lib/hr-skill-type';
export {
  checkSkillTypeContent,
  compareSkillTypeOrder,
  computeLevelsCount,
  computeSkillTypeDefaultColor,
  computeSkillTypeDisplayName,
  planSkillTypeCopy,
  planSkillTypeLevelOnchange,
  SKILL_TYPE_ACTIVE_DEFAULT,
  SKILL_TYPE_COLOR_MAX,
  SKILL_TYPE_COLOR_MIN,
} from './lib/hr-skill-type';

export type { SkillDisplayNameValues, SkillOrder } from './lib/hr-skill';
export {
  compareSkillOrder,
  computeSkillColor,
  computeSkillDisplayName,
  SKILL_SEQUENCE_DEFAULT,
} from './lib/hr-skill';

export type { SkillLevelOrder, SkillLevelRef } from './lib/hr-skill-level';
export {
  checkLevelProgress,
  compareSkillLevelOrder,
  computeSkillLevelId,
  computeTechnicalIsNewDefault,
  getDefaultLevelClearIds,
  LEVEL_PROGRESS_RANGE_MESSAGE,
} from './lib/hr-skill-level';

export type {
  DefaultSkillTypeValues,
  IndividualSkillDisplayNameValues,
  SkillTypeCandidate,
} from './lib/hr-job-skill';
export {
  canEditCertificationValidityPeriod,
  computeIndividualSkillDisplayName,
  computeSkillId,
  computeValidFromDefault,
  getDefaultSkillTypeId,
  JOB_SKILL_LINKED_FIELD,
  JOB_SKILL_REC_NAME,
} from './lib/hr-job-skill';

export type {
  JobSkillDomain,
  JobSkillDomainLeaf,
  JobSkillLink,
  JobSkillValidity,
} from './lib/hr-job';
export {
  computeCurrentJobSkillIds,
  computeSkillIds,
  currentJobSkillFilterDomain,
  JOB_SKILL_TYPE_DOMAIN,
  mergeJobSkillCommands,
  searchCurrentJobSkillDomain,
  UnsupportedJobSkillSearchOperator,
} from './lib/hr-job';
