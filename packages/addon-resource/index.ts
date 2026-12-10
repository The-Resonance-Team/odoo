// Public entry point: pure ports of Odoo 20 resource.mixin and resource.resource
// behavior, plus the resource.calendar hours they read. Implementation lives in
// lib/ and is private (packages/README.md). ORM wiring, DML, the users/company
// model hooks and the leave workflow are not ported; docs/diff/resource-mixin.md
// maps every method to ported, gap or out of scope.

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
