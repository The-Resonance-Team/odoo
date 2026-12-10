// Time rule and work entry type entry point. Implementation lives in lib/ and is private
// (packages/README.md); docs/diff/hr-holidays-*.md map every method.

export type {
  CountAs,
  CountDaysAs,
  LeaveValidationType,
  UnitOfMeasure,
  WorkEntryTypeDefaults,
} from './lib/work-entry-type-fields';

export {
  checkNegativeCap,
  NEGATIVE_CAP_ERROR,
  WORK_ENTRY_TYPE_DEFAULTS,
} from './lib/work-entry-type-fields';

export type {
  AllocationRequirementEditValues,
  AllowRequestOnTopValues,
  DateRange,
  EligibleForAccrualRateValues,
} from './lib/work-entry-type-checks';

export {
  ACCRUAL_RATE_ERROR,
  ALLOCATION_REQUIREMENT_ERROR,
  ALLOW_REQUEST_ON_TOP_ERROR,
  COUNT_DAYS_AS_ERROR,
  checkAllocationRequirementEditValidity,
  checkAllowRequestOnTop,
  checkEligibleForAccrualRate,
  checkLeavesForCountDaysAs,
  checkOverlappingPublicHolidays,
  dropUnchangedRequiresAllocation,
  OVERLAPPING_PUBLIC_HOLIDAYS_ERROR,
} from './lib/work-entry-type-checks';

export type {
  AllocationBalance,
  SelectValidWorkEntryTypeValues,
  ValidAllocationContext,
  ValidAllocationScope,
  WorkEntryTypeAllocationValues,
} from './lib/work-entry-type-allocation';

export {
  allowedExcess,
  computeValidAllocationScope,
  getWorkEntryTypesWithValidAllocations,
  hasUsableAllocation,
  selectValidWorkEntryType,
} from './lib/work-entry-type-allocation';

export type {
  AllocationDaysRow,
  SearchOperator,
  VirtualRemainingLeavesType,
  WorkEntryTypeBalance,
  WorkEntryTypeBalanceData,
  WorkEntryTypeCountRow,
} from './lib/work-entry-type-search';

export {
  computeIsUsed,
  computeLeavesForType,
  countByWorkEntryType,
  countForWorkEntryType,
  filterWorkEntryTypeIdsByMaxLeaves,
  isValidForVirtualRemainingLeaves,
  matchesSearchValue,
  pageSortedBySequence,
  sumAllocationDaysByType,
} from './lib/work-entry-type-search';

export type {
  AllocationPeriod,
  ClosestExpiring,
  ExpiringAllocationValues,
} from './lib/work-entry-type-expiration';

export {
  getClosestExpiringLeavesDateAndCount,
  hasAccrualAllocation,
  hasFutureAllocation,
} from './lib/work-entry-type-expiration';

export type {
  DisplayNameContext,
  WorkEntryTypeDisplayNameValues,
} from './lib/work-entry-type-display';

export {
  computeWorkEntryTypeDisplayName,
  requestedDisplayName,
} from './lib/work-entry-type-display';

export type {
  BaseOutputInterval,
  OutputLeaveRule,
  OutputLeaveSource,
  OutputLeaveVals,
  OutputLeaveValsValues,
  OutputMergeKey,
  OutputRuleValues,
  ResolvedOutputInterval,
} from './lib/time-rule-output';

export {
  getOutputLeaveMergeKey,
  getOutputLeaveVals,
  resolveBaseOutputIntervals,
  resolveOutputIntervals,
} from './lib/time-rule-output';

export type {
  AllocationCredit,
  AllocationCreditLog,
  AllocationCreditPlan,
  AllocationCreditRow,
  AllocationCreditRule,
  AllocationCreditSource,
  AllocationCreditValues,
} from './lib/time-rule-allocation';

export { planAllocationCredits, sortAllocationsByExpiration } from './lib/time-rule-allocation';

export type {
  AllowedWorkEntryTypeValues,
  DefaultWorkEntryTypeValues,
  SelectableWorkEntryType,
} from './lib/leave-work-entry-type';

export {
  computeAllowedWorkEntryTypeIds,
  selectDefaultWorkEntryType,
} from './lib/leave-work-entry-type';
