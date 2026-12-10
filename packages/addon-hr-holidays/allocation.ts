// Allocation and accrual plan entry point. Implementation lives in lib/ and is private
// (packages/README.md); docs/diff/hr-holidays-*.md map every method.

export type {
  DescriptionValidityValues,
  DurationUnit,
  TitleValues,
} from './lib/allocation-duration';

export {
  computeDescription,
  computeDescriptionValidity,
  computeDurationDisplay,
  computeNumberOfHours,
  convertDuration,
  convertFromTypeRequestUnit,
  convertToTypeRequestUnit,
  getRequestUnit,
  getTitle,
  inverseNumberOfDaysDisplay,
  inverseNumberOfHours,
} from './lib/allocation-duration';

export type { AccrualData, InitAccrualPlanValues } from './lib/allocation-dates';

export {
  checkDateFromDateTo,
  computeAccrualPlanOnchange,
  getDaysAfterExpiration,
  getInitAccrualPlanValues,
  hasExpiringDays,
} from './lib/allocation-dates';

export {
  computeManagerId,
  computeWorkEntryTypeId,
  computeWorkEntryTypeOnchange,
} from './lib/allocation-links';

export type { NegativeAllocationValues } from './lib/allocation-checks';

export {
  checkAccrualPlanId,
  checkAccrualPlanWorkEntryType,
  checkNegativeAllocation,
} from './lib/allocation-checks';

export type {
  AllocationState,
  ApprovalUpdateResult,
  ApprovalUpdateValues,
  NextStates,
  NextStatesValues,
  ResponsibleForApproval,
  ResponsibleForApprovalValues,
  ValidationType,
} from './lib/allocation-state';

export {
  checkApprovalUpdate,
  getNextStatesByState,
  getResponsibleForApproval,
} from './lib/allocation-state';

export type {
  AccrualLevelsAtDate,
  AccrualLevelsForAccrual,
  LevelAtDate,
  TransitionMode,
} from './lib/allocation-accrual-levels';

export {
  computeLvlsBoundaries,
  getCurrentAccrualPlanLevelIdx,
  getCurrentAccrualPlanLevelIdxForAccrual,
  getCurrentAccrualPlanLevels,
  getNextLvlStart,
} from './lib/allocation-accrual-levels';

export type { AccrualBalanceData } from './lib/allocation-accrual';

export {
  addDaysToAllocation,
  computePeriodAddedDuration,
  getAccrualAllocationData,
  initAccrualCalls,
  processCarryoverDate,
} from './lib/allocation-accrual';

export type { CarryoverPlanValues } from './lib/accrual-plan';

export {
  computeCarryoverDay,
  computeEmployeeCount,
  computeIsBasedOnWorkedTime,
  computeLevelCount,
  computeShowTransitionMode,
  getNextCarryoverDate,
} from './lib/accrual-plan';

export type {
  AccrualFrequency,
  AccrualLevelCheckValues,
  AccrualLevelDateValues,
  AccrualLevelValues,
  AccrualValidityType,
  AddedValueType,
  CarryoverOptions,
  MilestoneDate,
  StartType,
  UnusedAccrualAction,
  YearlyGainValues,
} from './lib/accrual-level-types';

export {
  checkLevelDates,
  checkMaximumLeaves,
  computeAccrualValidity,
  computeActionWithUnusedAccruals,
  computeAddedValueType,
  computeCanModifyValueType,
  computeCarryoverOptions,
  computeFirstMonthDay,
  computeMaximumLeave,
  computeMilestoneDate,
  computeSecondMonthDay,
  computeSequence,
  computeYearlyDay,
  computeYearlyGain,
  inverseAddedValueType,
  inverseMilestoneDate,
  setDay,
} from './lib/accrual-level';

export {
  getHourlyFrequencies,
  getLevelTransitionDate,
  getNextDate,
  getPreviousDate,
  getStartDate,
} from './lib/accrual-level-dates';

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
  AllocationCredit,
  AllocationCreditLog,
  AllocationCreditPlan,
  AllocationCreditRow,
  AllocationCreditRule,
  AllocationCreditSource,
  AllocationCreditValues,
} from './lib/time-rule-allocation';

export { planAllocationCredits, sortAllocationsByExpiration } from './lib/time-rule-allocation';
