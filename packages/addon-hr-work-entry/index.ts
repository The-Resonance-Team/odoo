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
  AllocationRow,
  ApplyOutputInput,
  ApplyOutputResult,
  ApplyOutputSource,
  CalendarLeave,
  CalendarSource,
  EmployeeRef,
  EvaluateRulesSource,
  PeriodSource,
  PipelineInterval,
  QuantityPeriod,
  RecordInterval,
  SourceInterval,
  SourceRuleInterval,
  SourceWrite,
  ThresholdOperator,
  TimeRule,
  VersionRef,
  WorkEntrySourceRecord,
  WorkEntryType,
  WorkEntryTypeRef as TimeRuleWorkEntryTypeRef,
  WorkEntryVal,
  WorkingHoursMode,
  WorkIntervalsByCalendar,
  WorkIntervalsByType,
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

export {
  MS_PER_HOUR,
  MS_PER_SECOND,
  addDays,
  addHours,
  addMilliseconds,
  combineDayAndTime,
  dateKey,
  endOfDay,
  floatToTime,
  hoursBetween,
  isEndOfDay,
  isStartOfDay,
  naiveDate,
  pythonWeekday,
  secondsBetween,
  startOfDay,
  timeOfDay,
  toLocal,
  toUtc,
  utcSecondsBetween,
} from './lib/datetime';

export type { TimeOfDay } from './lib/datetime';

export {
  dummyIntervals,
  hoursOf,
  pipelineIntervals,
  splitByWindow,
  sumIntervals,
  trimHoursFromEnd,
  trimHoursFromStart,
} from './lib/interval-ops';

export type { SplitByWindowResult } from './lib/interval-ops';

export { floatCompareAtDigits } from './lib/float-utils';

export { parsePythonLiteral } from './lib/python-literal';

export {
  checkEmployeeDomain,
  computeAmountRate,
  computeCalendarSource,
  computeConditionLabel,
  computeCountryId,
  computeCountryWorkEntryTypeIds,
  computeExpectedHours,
  computeQuantityPeriod,
  getApplicableEmployees,
  getScheduleCalendar,
  pythonG,
  weekdayFlags,
} from './lib/rule-computes';

export type {
  ApplicableEmployeesInput,
  ApplicableEmployeesResult,
  CalendarSourceValues,
  ConditionLabelValues,
  CountryIdValues,
  CountryWorkEntryTypeValues,
  ScheduleCalendarValues,
} from './lib/rule-computes';

export {
  buildHourWindowIntervals,
  buildRuleDayIntervals,
  datesToDayIntervals,
} from './lib/day-intervals';

export type { HourWindowInput, RuleDayIntervalsInput } from './lib/day-intervals';

export { buildWorkIntervalsByCalendar, getWorkIntervals } from './lib/work-intervals';

export type {
  BuildWorkIntervalsInput,
  CalendarIntervalProvider,
  CalendarIntervals,
  LeaveIntervalProvider,
  VersionPeriod,
  WorkIntervalsInput,
} from './lib/work-intervals';

export { resolveOutputIntervals } from './lib/output-resolve';

export type { ResolvedOutputInterval } from './lib/output-resolve';

export { applyOutput } from './lib/apply-output';

export { evaluatePeriod } from './lib/evaluate-period';

export type { EvaluatePeriodInput, EvaluatePeriodResult } from './lib/evaluate-period';

export { evaluateRules } from './lib/evaluate-rules';

export type { EvaluateRulesInput, EvaluateRulesResult } from './lib/evaluate-rules';

export {
  getDeficitAlreadyCovered,
  getPipelineIntervalsLocalDefault,
  getSourceExtraFieldsDomainDefault,
  getTimeRuleBreakHours,
  getTimeRuleEndWriteVals,
  getWriteSourceExtraSourceFieldsDefault,
  mergeActiveIv,
  mergeRuleOutputs,
  toLocalDate,
} from './lib/source-mixin';

export type { DeficitAlreadyCoveredInput } from './lib/source-mixin';

export { EMPTY_PP, emptyWorkIntervals, ruleAnnotationVals, rulePp } from './lib/types';
