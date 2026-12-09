// Public entry point: pure ports of Odoo 20 project master data
// (project.project, project.project.stage, project.tags). Implementation lives
// in lib/ and is private (packages/README.md). ORM wiring, searches, mail and
// chatter, portal access, Google maps, DML and access URLs are not ported;
// docs/diff/project-master.md maps every method to ported, gap or out of scope.

export type {
  CountableProject,
  CountableTask,
  TaskCountInput,
  TaskCountOptions,
} from './lib/task-counts';
export {
  CLOSED_TASK_STATES,
  computeClosedTaskCount,
  computeOpenTaskCount,
  computeTaskCount,
  getOpenTaskStates,
} from './lib/task-counts';

export type { FavoriteDomainCondition, FavoriteProject } from './lib/favorite';
export {
  computeIsFavorite,
  searchIsFavorite,
  setFavoriteUserIds,
  toggleFavorite,
} from './lib/favorite';

export type {
  MilestoneCounts,
  MilestoneExceededInput,
  MilestoneRecord,
  MilestoneTask,
  NextMilestoneInfoInput,
  NextMilestoneInput,
  NextMilestoneSelection,
  NextMilestoneStatus,
} from './lib/milestones';
export {
  computeIsDeadlineExceeded,
  computeIsDeadlineFuture,
  computeIsMilestoneExceeded,
  computeMilestoneCounts,
  computeNextMilestoneInfo,
  computeNextMilestoneSelection,
  computeReachedDate,
} from './lib/milestones';

export type { AllowedInternalUserValues, InternalUser, ProjectCompanyValues } from './lib/company';
export {
  computeAllowedInternalUserIds,
  computeCompanyId,
  computeCurrencyId,
  computeResourceCalendarId,
} from './lib/company';

export type {
  AnalyticAccountState,
  CompanyOnchangeDecision,
  CompanyOnchangeValues,
  ProjectCompanyCheckValues,
  ProjectCompanyError,
  StageCompanyCheckValues,
  StageCompanyError,
} from './lib/project-checks';
export {
  checkProjectCompanyConsistency,
  checkProjectStageCompany,
  computeAccountCompanyId,
  computeCompanyOnchange,
} from './lib/project-checks';

export type {
  CollaboratorCountInput,
  RatingTaskType,
  UpdateCountInput,
} from './lib/project-metrics';
export {
  STATUS_COLOR,
  computeAccessInstructionMessage,
  computeCollaboratorCount,
  computeLastUpdateColor,
  computeLastUpdateStatus,
  computeShowRatings,
  computeTaskCompletionPercentage,
  computeUpdateCounts,
} from './lib/project-metrics';

export type { FeaturesEnabledValues, GroupChange, ProjectFeature } from './lib/features';
export {
  PROJECT_FEATURES_MAPPING,
  computeFeaturesEnabled,
  computeProjectGroupChange,
} from './lib/features';

export type {
  ProjectDateValues,
  ProjectWriteValues,
  TaskDefaultValues,
  TaskProjectValues,
} from './lib/project-write';
export { mapTasksDefaultValues, normalizeProjectDateWrites } from './lib/project-write';

export type {
  StageCompanyChangeError,
  StageCompanyChangeInput,
  StageOrderValues,
  StageProjectRef,
  UnarchiveWizardInput,
} from './lib/project-stage';
export {
  checkStageCompanyChange,
  selectProjectsByStage,
  selectStageForCompany,
  shouldOpenUnarchiveWizard,
} from './lib/project-stage';

export type { DomainLeaf, TagDomainRestriction, TagRecord } from './lib/project-tags';
export {
  arrangeTagListById,
  findExistingTagByName,
  getRemainingTagSearchLimit,
  restrictTagDomain,
  toTagNameSearchResult,
} from './lib/project-tags';
export type {
  PersonalStageCandidate,
  TaskDisplayInProjectInput,
  TaskDisplayNameInput,
  TaskProjectIdInput,
  TaskStateInput,
} from './lib/task-core';
export {
  computeTaskDisplayInProject,
  computeTaskDisplayName,
  computeTaskIsClosed,
  computeTaskPersonalStageId,
  computeTaskProjectId,
  computeTaskState,
} from './lib/task-core';

export type {
  AllowTaskDependenciesInput,
  DependOnCounts,
  DependOnCountsInput,
  DependentTasksCountInput,
} from './lib/task-dependency';
export {
  computeAllowTaskDependencies,
  computeDependOnCounts,
  computeDependentTasksCount,
} from './lib/task-dependency';

export type { RecurringCountInput, RepeatInput, RepeatValues } from './lib/task-recurrence';
export { computeRecurringCount, computeRepeatValues } from './lib/task-recurrence';

export type { ElapsedInput, ElapsedValues, WorkDuration } from './lib/task-elapsed';
export { computeElapsed, computeSubtaskAllocatedHours } from './lib/task-elapsed';
