export type {
  CountAs,
  WorkEntryTypeRef,
  CodeUnicityValues,
  CopyWorkEntryTypeValues,
  WorkEntryTypeCountryGroup,
  MoreVals,
  DefaultWorkEntryTypeValues,
} from './lib/work-entry-type';

export {
  checkCodeUnicity,
  checkCountryId,
  computeResourceCalendarSelectable,
  copyWorkEntryTypeCode,
  COUNTRY_ID_ERROR,
  getBypassingWorkEntryTypeCodes,
  getDefaultWorkEntryTypeId,
  getIntervalWorkEntryType,
  getMoreValsAttendanceInterval,
  getMoreValsLeaveInterval,
  getNoWetOrWetMatch,
} from './lib/work-entry-type';

export type {
  CountryScopedType,
  AllowedWorkEntryTypeValues,
  DefaultAttendanceWorkEntryTypeValues,
} from './lib/company';

export { computeAllowedWorkEntryTypeIds, getDefaultAttendanceWorkEntryTypeId } from './lib/company';

export type {
  AttendanceAllowedWorkEntryTypeValues,
  AttendanceDisplayNameValues,
  AttendanceInterval,
  CalendarAttendance,
  CheckAttendanceWorkEntryTypeValues,
  CountAs as CalendarCountAs,
  LeaveAllowedWorkEntryTypeValues,
  LeaveWorkEntryTypeValues,
  ResourceCalendarLeave,
  WorkEntryTypeRef as CalendarWorkEntryTypeRef,
} from './lib/calendar';

export {
  checkAttendanceWorkEntryTypeId,
  computeAttendanceAllowedWorkEntryTypeIds,
  computeAttendanceDisplayName,
  computeLeaveAllowedWorkEntryTypeIds,
  computeLeaveWorkEntryTypeIds,
  copyLeaveVals,
  formatDuration,
  getReferenceHoursPerDay,
  isWorkPeriod,
  removeAbsenceIntervals,
} from './lib/calendar';

export type { DateLike, GenerateWorkEntryDates } from './lib/employee';

export { planGenerateWorkEntries, toDate } from './lib/employee';

export type {
  CalendarLeave,
  SourceInterval,
  VersionRef,
  WorkEntrySourceRecord,
  WorkEntryType,
  WorkEntryVal,
} from './lib/types';

export type { SourceIntervals } from './lib/intervals';

export type { WorkEntryGenerationHooks } from './lib/hooks';

export type {
  IntervalLeaveWorkEntryTypeValues,
  LeaveWorkEntryTypeDatesHook,
  LeaveWorkEntryTypeHook,
} from './lib/leave-intervals';

export {
  getIntervalLeaveWorkEntryType,
  getLeaveWorkEntryType,
  getLeaveWorkEntryTypeDates,
  getValidLeaveIntervals,
} from './lib/leave-intervals';

export type { RealAttendanceWorkEntryValues, RealIntervals } from './lib/real-intervals';

export {
  getRealAttendanceWorkEntryVals,
  getRealAttendances,
  getRealLeavesStatic,
  getRealLeavesStaticAttendance,
  getRealWorkedLeaves,
  hasStaticWorkEntries,
} from './lib/real-intervals';

export type { VersionGenerationInput } from './lib/version-generation';

export { getVersionWorkEntriesValues } from './lib/version-generation';

export type { WorkEntriesValuesInput } from './lib/work-entries-values';

export { getWorkEntriesValues } from './lib/work-entries-values';

export type {
  WorkDaysCalendar,
  WorkDaysDataByPeriod,
  WorkDaysDataByPeriodInput,
  WorkDaysEmployee,
  WorkDaysPeriod,
} from './lib/postprocess';

export {
  enrichWorkEntryVal,
  generateWorkEntriesPostprocessAdaptToCalendar,
  getWorkDaysDataByPeriod,
  getWorkEntryMergeKey,
  periodKey,
} from './lib/postprocess';
