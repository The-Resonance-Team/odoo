// Public entry point: pure ports of the Odoo 20 gamification addon
// (badge granting, karma tracking and ranks, challenge periods, ranking and
// rewards, goals and goal definitions, action builders). Implementation lives
// in lib/ and is private (packages/README.md). The ORM writes, crons, mail
// wiring and SQL are not ported; docs/diff/gamification.md maps every method
// to ported, gap or out of scope.

export type { DateString } from './lib/dates';
export {
  addDays,
  addMonths,
  addYears,
  datePart,
  daysBetween,
  daysInMonth,
  firstDayOfMonth,
  formatDate,
  lastDayOfMonth,
  mondayOfWeek,
  toDatetimeString,
  yesterday,
} from './lib/dates';

export { pythonRound } from './lib/python';

export type {
  BadgeGrantInput,
  BadgeGrantStatus,
  BadgeGrantingError,
  BadgeGrantingResult,
  BadgeOwner,
  BadgeOwnerRecord,
  BadgeOwnersInfo,
  BadgeRuleAuth,
  BadgeUserCreateValues,
  BadgeUserStats,
} from './lib/badge';
export {
  BADGE_REQUIRED,
  CAN_GRANT,
  NOBODY_CAN_GRANT,
  TOO_MANY,
  USER_NOT_VIP,
  badgeWizardCreateValues,
  badgeWizardSelfGrantError,
  canGrantBadge,
  challengeRewardBadgeValues,
  checkGranting,
  computeBadgeUserStats,
  computeOwnersInfo,
  remainingSending,
} from './lib/badge';

export type {
  AddKarmaValues,
  KarmaGainPosition,
  KarmaGainRange,
  KarmaOrigin,
  KarmaTrackingEntry,
  KarmaTrackingRecord,
  KarmaTrackingValues,
  KarmaUser,
} from './lib/karma';
export {
  computeGain,
  computeKarma,
  computeKarmaGainPositions,
  consolidationReason,
  consolidationWindow,
  karmaTrackingFromAddKarma,
  karmaTrackingFromUserCreate,
  karmaTrackingFromUserWrite,
  normalizeTrackingValues,
  normalizeTrackingValuesList,
  originRefModelName,
  planKarmaTracking,
  rankUserIdsByKarmaGain,
} from './lib/karma';

export type {
  BulkRankRecomputePlan,
  BulkRankWrite,
  KarmaRank,
  RankedUser,
  RankRecomputePlan,
  RankValues,
  RankWrite,
  RankWriteRecomputeRange,
} from './lib/karma-rank';
export {
  checkKarmaMin,
  countUsersByRank,
  createRecomputeMinKarma,
  getNextRank,
  planRankRecompute,
  planRankRecomputeBulk,
  rankForKarma,
  rankWriteRecomputeRange,
  shouldNotifyRankChange,
  shouldRecomputeRankInBulk,
  sortRanks,
} from './lib/karma-rank';

export type {
  AcceptChallengeCommands,
  ChallengeCronPlan,
  ChallengeCronRecord,
  ChallengePeriod,
  ChallengeState,
  ChallengeUserDomainState,
  ChallengeWriteEffect,
  PeriodDates,
  ReportFrequency,
  X2mCommand,
} from './lib/challenge';
export {
  acceptChallengeCommands,
  challengeEnded,
  challengeStateWriteEffect,
  challengeUserDomainCommands,
  challengeUsersChanged,
  defaultChallengeUserDomain,
  discardChallengeCommands,
  goalInitialCurrent,
  nextReportDate,
  planChallengeCron,
  planChallengeUserRecompute,
  startEndDateForPeriod,
} from './lib/challenge';

export type {
  ChallengeGoal,
  ChallengeLine,
  ChallengeLineDefinition,
  ChallengeVisibilityMode,
  Challenger,
  GoalComputationMode,
  GoalDisplayMode,
  RankingGoal,
  SerializedChallengeLine,
  SerializedPersonalLine,
  SerializedRankingGoal,
  SerializedRankingLine,
  SerializeChallengeLinesOptions,
} from './lib/challenge-ranking';
export {
  MAX_VISIBILITY_RANKING,
  computeTopNUsers,
  serializeChallengeLines,
  sortRankingGoals,
} from './lib/challenge-ranking';

export type { ChallengeRewardInput, ChallengeRewardPlan } from './lib/challenge-reward';
export { planChallengeRewards } from './lib/challenge-reward';

export type {
  ChallengeLineRef,
  ExistingGoal,
  GeneratedGoalValues,
  GoalGenerationInput,
  GoalGenerationPlan,
} from './lib/goal-generation';
export { planChallengeGoals } from './lib/goal-generation';

export type {
  GoalCondition,
  GoalState,
  GoalWriteInput,
  GoalWriteValues,
  ManualGoalAction,
} from './lib/goal';
export {
  computeCompleteness,
  computeGoalColor,
  filterFormViews,
  goalWriteError,
  goalWriteValues,
  manualGoalAction,
  remindDelayWriteValues,
  shouldReportGoalProgress,
} from './lib/goal';

export type { ComputationModeError, GoalDefinitionCheckInput } from './lib/goal-definition';
export {
  DOMAIN_TEMPLATE,
  buildFieldDomain,
  computeFullSuffix,
  isSumSupportedTtype,
  validateComputationMode,
} from './lib/goal-definition';

export type { GoalDefinitionAction, KarmaReportAction, UsersAction } from './lib/actions';
export { challengeUsersAction, goalDefinitionAction, karmaReportAction } from './lib/actions';
