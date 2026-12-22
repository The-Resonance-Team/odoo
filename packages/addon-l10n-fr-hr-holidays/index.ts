// Public French time off entry point. Implementation lives in lib/ and is
// private (packages/README.md); docs/diff/l10n-fr-hr-holidays.md maps every
// Odoo method to ported, gap or out of scope.

export type { FrenchLeaveErrorCode } from './lib/errors';
export {
  FrenchLeaveError,
  MISSING_REFERENCE_WORK_ENTRY_TYPE_ERROR,
  NO_WORK_HOURS_ERROR,
} from './lib/errors';

export type { DayPeriod, FrenchAttendance } from './lib/attendance';
export { attendancesOnDate, isWorkPeriod, worksOnDate } from './lib/attendance';

export type { FrenchLeaveAppliesInput } from './lib/leave-applies';
export { l10nFrLeaveApplies } from './lib/leave-applies';

export type {
  FrenchDateFromTo,
  FrenchDateFromToComputeInput,
  FrenchDateFromToInput,
  FrenchDateFromToResult,
} from './lib/date-from-to';
export { computeFrenchDateFromTo, getFrDateFromTo } from './lib/date-from-to';

export type { FrenchPublicHoliday } from './lib/public-holidays';
export { getPublicHolidayDays } from './lib/public-holidays';

export type {
  FrenchCompanyCalendar,
  FrenchDurationLeave,
  FrenchDurationsInput,
} from './lib/durations';
export { getFrenchLeaveDurations } from './lib/durations';

export type { FrenchReferenceWorkEntryTypeInput } from './lib/reference-work-entry-type';
export { getFrReferenceWorkEntryType } from './lib/reference-work-entry-type';

export type {
  FrenchDomainLeave,
  FrenchPublicHolidayDomain,
  FrenchWorkEntryLeaveDomain,
  FrenchWorkEntryLeaveDomainInput,
} from './lib/domains';
export { frenchPublicHolidayDomain, frenchWorkEntryLeaveDomain } from './lib/domains';

export type {
  FrenchVersionSelectionInput,
  FrenchWorkEntryInput,
  FrenchWorkEntryLeave,
  FrenchWorkEntryPlan,
  FrenchWorkEntryValue,
  FrenchWorkEntryVersion,
  WorkEntryValue,
} from './lib/work-entries';
export { fillFrenchWorkEntryGaps, isFrenchVersion } from './lib/work-entries';

export type { ClockTime, WallClock } from './lib/tz';
export {
  calendarDateAt,
  floatToTime,
  utcDayOf,
  wallClockAt,
  wallClockToUtc,
  zonedDayHourToUtc,
} from './lib/tz';
