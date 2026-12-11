// Public entry point: pure ports of Odoo 20 hr_recruitment_skills.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, views, data, security and DML are not ported;
// docs/diff/hr-recruitment-skills.md maps every method to ported, gap or out
// of scope.

export type {
  ApplicantSkillRef,
  EmployeeSkillCreateValues,
  EmployeeSkillSource,
} from './lib/applicant-skill';
export {
  APPLICANT_SKILL_LINKED_FIELD,
  computeApplicantSkillIds,
  getCurrentSkillsByApplicant,
  getEmployeeSkillCreateVals,
  mergeApplicantSkillCommands,
} from './lib/applicant-skill';

export type {
  ApplicantSkillCommand,
  ApplicantSkillLink,
  ApplicantSkillValues,
  MapApplicantSkillCommandsValues,
  OtherApplicantSkillLink,
} from './lib/applicant-skill';
export { mapApplicantSkillCommands } from './lib/applicant-skill';

export type {
  JobRequirements,
  MatchingScoreValues,
  MatchingScores,
  MatchingSkillResult,
  MatchingSkillValues,
  SkillProgress,
} from './lib/applicant-matching';
export { computeMatchingScores, computeMatchingSkillIds } from './lib/applicant-matching';

export type {
  ApplicantDisplayNameValues,
  ApplicantNameSearchRow,
  ApplicantNameSearchValues,
} from './lib/applicant-display';
export { computeApplicantDisplayName, rankApplicantsForNameSearch } from './lib/applicant-display';

export type {
  JobApplicantMatchingResult,
  JobApplicantMatchingValues,
  JobDisplayNameValues,
  JobNameSearchRow,
  JobNameSearchValues,
} from './lib/job-matching';
export {
  computeApplicantMatchingScore,
  computeJobDisplayName,
  rankJobsForNameSearch,
} from './lib/job-matching';

export type {
  JobAddApplicantsContext,
  JobAddApplicantsContextValues,
} from './lib/applicant-actions';
export { getJobAddApplicantsContext } from './lib/applicant-actions';

export type {
  JobAddApplicantsActionContext,
  JobAddApplicantsActionValues,
  MatchingApplicantRow,
  RecruitmentDomainLeaf,
} from './lib/job-actions';
export {
  computeMatchingApplicantsActionContext,
  computeMatchingApplicantsDomain,
  getJobAddApplicantsActionContext,
  planMatchingApplicantSequences,
} from './lib/job-actions';
