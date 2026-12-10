// Public entry point: pure ports of Odoo 20 resource behavior. Implementation lives
// in lib/ and is private (packages/README.md); docs/diff/resource-*.md map every method.

export type {
  CalendarAttendance,
  CalendarHoursCheckValues,
  DaysPerWeekValues,
  FullTimeHoursValues,
  HoursPerWeekValues,
} from './lib/calendar-hours';

export {
  checkCalendarHours,
  computeDaysPerWeek,
  computeFullTimeRequiredHours,
  computeHoursPerDay,
  computeHoursPerWeek,
  HOURS_PER_DAY_ERROR,
  HOURS_PER_WEEK_ERROR,
} from './lib/calendar-hours';

export type { MixinCalendarValues, MixinCompanyValues, MixinTzValues } from './lib/mixin-fields';

export {
  computeMixinCompanyId,
  computeMixinResourceCalendarId,
  computeMixinTz,
} from './lib/mixin-fields';

export type {
  CopiedResource,
  MixinCreatePlan,
  MixinCreateValues,
  MixinResourceValues,
  ResourceCopyDefaults,
} from './lib/mixin-create';

export {
  applyCopiedResources,
  mapResourceCopyDefaults,
  planMixinCreate,
  prepareResourceValues,
  resolveExistingResourceTz,
  resolveMixinTz,
} from './lib/mixin-create';

export type {
  MixinCalendarRecord,
  MixinResourceRecord,
  ResourceCalendarHours,
} from './lib/mixin-calendars';

export {
  getCalendars,
  getHoursPerDayBatch,
  getHoursPerWeekBatch,
  groupRecordIdsByCalendar,
  mapResourceResultsToRecords,
} from './lib/mixin-calendars';

export type {
  CompanyOnchangeValues,
  ResourceCreateDefaults,
  ResourceCreateValues,
  ResourceDefaultGetValues,
  UserOnchangeValues,
} from './lib/resource-defaults';

export {
  computeCompanyOnchangeCalendar,
  computeResourceCreateValues,
  computeResourceDefaultGetCalendar,
  computeResourceTzDefault,
  computeUserOnchangeTz,
} from './lib/resource-defaults';

export type {
  CalendarHours,
  FlexibleCalendarValues,
  ResourceCalendarData,
  ResourceCalendarDataValues,
  ResourceCalendarRef,
  ResourceTimezone,
} from './lib/resource-core';

export {
  checkTimeEfficiency,
  computeResourceHours,
  getCalendarDataAt,
  getCalendarsWithinPeriod,
  groupResourcesByTz,
  isFlexible,
  isFullyFlexible,
  matchesCalendarCompanyDomain,
  TIME_EFFICIENCY_ERROR,
} from './lib/resource-core';

export type { Compare, Interval, IntervalsOptions } from './lib/intervals';

export { Intervals } from './lib/intervals';

export { intervalsOverlap, invertIntervals } from './lib/interval-helpers';

export type { CalendarDate } from './lib/calendar-date';

export {
  addCalendarDays,
  calendarDaysBetween,
  compareCalendarDates,
  formatCalendarDate,
  iterateCalendarDays,
  utcDayOf,
  utcStartOfDay,
  weekdayOf,
} from './lib/calendar-date';

export type {
  Attendance,
  AttendanceCommand,
  AttendanceCreateValues,
  CalendarType,
  CompanyCalendar,
} from './lib/attendance';

export {
  filterAttendancesByDate,
  getAttendancesByDate,
  getAttendancesToUnlink,
  getDefaultAttendanceIds,
  matchesAttendanceDate,
} from './lib/attendance';

export type {
  ClosestWorkTimeInput,
  DaysData,
  DaysDataOptions,
  UnusualDaysInput,
} from './lib/calendar-intervals';

export {
  getAttendanceIntervalsDaysData,
  getClosestWorkTime,
  getReferenceHoursPerDay,
  getUnusualDays,
} from './lib/calendar-intervals';

export { MAX_DATE } from './lib/plain-date';

export type {
  AttendanceIdsComputeValues,
  AttendanceValues,
  CompanyCalendarAttendances,
  GlobalLeaveComputeValues,
  GlobalLeaveValues,
  WorkResourceRow,
} from './lib/resource-calendar';

export {
  computeAttendanceIds,
  computeGlobalLeaveValues,
  computeIsFulltime,
  computeWorkResourcesCount,
  computeWorkTimeRate,
} from './lib/resource-calendar';

export type {
  DayPeriod,
  DayPeriodValues,
  DurationHoursValues,
  HoursValues,
  RecurrencyUntilValues,
} from './lib/attendance-values';

export {
  computeDayPeriod,
  computeDayofweek,
  computeDurationBased,
  computeDurationHours,
  computeHours,
  computeRecurrencyUntil,
} from './lib/attendance-values';

export type { AttendanceIssueOptions } from './lib/attendance-checks';

export {
  checkAttendanceForDate,
  checkDurationHoursRange,
  checkFixedCalendarAttendances,
  checkPreventDateOnExcludedOccurrence,
  checkRecurrencyCount,
  checkRecurrencyInterval,
  checkRecurrencyUntilDate,
} from './lib/attendance-checks';

export type {
  AttendanceHours,
  IdentifiedAttendance,
  RecurrentAttendance,
} from './lib/attendance-types';

export { checkVariableCalendarAttendances } from './lib/attendance-variable';
