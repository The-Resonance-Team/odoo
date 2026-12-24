// Public entry point: pure ports of Odoo 20 gamification_sale_crm. At the
// pin the addon has no Python or JavaScript models: it ships goal-definition,
// challenge and challenge-line data records plus translations. This package
// ports those records as plain typed values and the domain decisions they
// encode. The XML import, the gamification engine, views, assets and
// translations stay with the caller; docs/diff/gamification_sale_crm.md maps
// every item.

export type {
  Domain,
  DomainLeaf,
  DomainOperator,
  DomainRecord,
  DomainScalar,
  DomainValue,
} from './lib/domain';
export { matchesDomain } from './lib/domain';

export type {
  GoalComputationMode,
  GoalCondition,
  GoalDefinition,
  GoalModel,
} from './lib/goal-definitions';
export { CRM_GOAL_DEFINITIONS, findGoalDefinition } from './lib/goal-definitions';

export type {
  Challenge,
  ChallengeLine,
  ChallengePeriod,
  ChallengeVisibilityMode,
  ReportMessageFrequency,
} from './lib/challenges';
export {
  buildChallengeUserDomain,
  CRM_CHALLENGE_LINES,
  CRM_CHALLENGES,
  findChallenge,
  getChallengeLines,
} from './lib/challenges';
