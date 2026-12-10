// Public entry point: pure ports of Odoo 20 resource behavior. Implementation
// lives in lib/ and is private (packages/README.md). ORM wiring, DML, the
// users/company model hooks, the leave workflow, the leaves cron and timezone
// database lookups are not ported; docs/diff/resource-mixin.md and
// docs/diff/resource-intervals.md map every method to ported, gap or out of scope.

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

// Public entry point: pure ports of the Odoo 20 resource interval engine and
// the interval methods of resource.calendar. Implementation lives in lib/ and
// is private (packages/README.md). ORM wiring, DML, the leave cron, timezone
// database lookups and the attendance/leave interval builders are not ported;
// docs/diff/resource-intervals.md maps every method to ported, gap or out of
// scope.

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
