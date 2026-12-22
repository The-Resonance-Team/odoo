// Public India Time Off entry point (l10n_in_hr_holidays).
// Implementation lives in lib/ and is private (packages/README.md); the ledger
// is docs/diff/l10n-in-hr-holidays.md.

export type {
  CalendarDate,
  HalfDayPeriod,
  PublicHolidayRecord,
  RequestUnit,
  SandwichCalendar,
  SandwichContext,
  SandwichContextInput,
  SandwichDuration,
  SandwichLeave,
  SandwichPolicy,
} from './lib/types';

export type { SandwichPolicyOption } from './lib/work-entry-type';
export { DEFAULT_SANDWICH_POLICY, SANDWICH_POLICIES, sandwichPolicy } from './lib/work-entry-type';

export type { FullDayRequestInput } from './lib/full-day';
export { isFullDayRequest } from './lib/full-day';

export { localDateAt } from './lib/local-date';

export type { PublicHolidayDatesInput } from './lib/public-holidays';
export { getPublicHolidayDates, groupPublicHolidayDatesByCompany } from './lib/public-holidays';

export { prepareSandwichContext } from './lib/sandwich-context';

export type { AdjacentNonWorkingOptions } from './lib/sandwich-days';
export {
  countAdjacentNonWorking,
  countDaysBySandwichPolicy,
  isWorkingDay,
} from './lib/sandwich-days';

export type { FindLinkedLeaveInput, LinkedLeaves } from './lib/sandwich-links';
export { findLinkedLeave, getLinkedLeaves } from './lib/sandwich-links';

export type { SandwichRuleContext } from './lib/sandwich-rule';
export { applySandwichRule } from './lib/sandwich-rule';

export type { SandwichDurationResult, SandwichDurationsInput } from './lib/sandwich-durations';
export { applySandwichToDurations } from './lib/sandwich-durations';

export type { NeighborDurationWrite, NeighborUpdateInput } from './lib/neighbor-updates';
export { planNeighborDurationUpdates } from './lib/neighbor-updates';

export { maxAllowedAbsenceHours } from './lib/absence-hours';

export type {
  OptionalHoliday,
  OptionalHolidayEvent,
  OptionalHolidayRangeInput,
} from './lib/optional-holiday';
export {
  buildOptionalHolidayEvents,
  checkOptionalHolidayCompany,
  filterOptionalHolidaysInRange,
  mergeSpecialDaysData,
  optionalHolidayDisplayName,
} from './lib/optional-holiday';

export type { Domain, DomainLeaf, OptionalHolidayLeave } from './lib/optional-holiday-unlink';
export {
  checkOptionalHolidayUnlink,
  hasLinkedLeaveRequest,
  isLeaveRequestLinkedToOptionalHolidays,
  optionalHolidayUnlinkLeaveDomain,
} from './lib/optional-holiday-unlink';

export type {
  OptionalHolidayDateCheckInput,
  OptionalHolidayDateCheckResult,
  OptionalHolidayDateLeave,
} from './lib/optional-holiday-dates';
export { checkOptionalHolidayRequestDates } from './lib/optional-holiday-dates';
