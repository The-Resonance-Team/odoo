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
  canEditCertificationValidityPeriod as canEditJobSkillCertificationValidityPeriod,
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

export type { CreateIndividualSkillValues, IndividualSkillRef, SkillTypeRef } from './lib/types';

export {
  checkDate,
  checkSkillLevel,
  checkSkillType,
  compareIndividualSkillOrder,
  computeCertificationSkillTypeCount,
  computeColor,
  computeDisplayName,
  computeDisplayWarningMessage,
  computeIsCertification,
  computeIsCertificationOnchange,
  canEditCertificationValidityPeriod,
  computeLevelProgress,
  computeLevelsCount as computeSkillTypeLevelsCount,
  getPassiveFields,
  selectDefaultSkillTypeId,
} from './lib/individual-skill';

export type {
  DateCheckSkill,
  IndividualSkillOrderValues,
  IsCertificationOnchangeResult,
  IsCertificationOnchangeValues,
  SkillLevelCheckValues,
  SkillTypeCheckValues,
} from './lib/individual-skill';

export type { OverlappingIndividualSkill } from './lib/overlap';

export { checkNotOverlappingRegularSkill, findOverlappingIndividualSkills } from './lib/overlap';

export type { ExpireIndividualSkillsPlan, ExpireIndividualSkillsValues } from './lib/expire';

export { planExpireIndividualSkills } from './lib/expire';

export type { CreateIndividualSkillsPlan, CreateIndividualSkillsValues } from './lib/create';

export { planCreateIndividualSkills } from './lib/create';

export type { EmployeeSkillRef } from './lib/employee-skill';

export { getCurrentSkillsByEmployee } from './lib/employee-skill';

export {
  computeCertificationIds,
  computeCurrentEmployeeSkillIds,
  computeDisplayCertificationPage,
  computeSkillIds as computeEmployeeSkillIds,
} from './lib/employee-skill-computes';

export type { InternalResumeLine, ResumeVersionRef } from './lib/internal-resume-lines';

export {
  checkResumeAccess,
  getInternalResumeLines,
  RESUME_ACCESS_MESSAGE,
} from './lib/internal-resume-lines';

export {
  checkResumeLineDates,
  computeExternalUrl,
  computeResumeLineColor,
  computeResumeLineName,
} from './lib/resume-line';

export type { ResumeLineOrderValues, ResumeLineTypeOrderValues } from './lib/resume-line-order';

export { compareResumeLineOrder, compareResumeLineTypeOrder } from './lib/resume-line-order';

export { computeResourceEmployeeSkillIds } from './lib/resource-employee';

export type { SkillTypeActiveRef } from './lib/skill-type-domain';

export { selectActiveSkillTypeSkillIds } from './lib/skill-type-domain';
