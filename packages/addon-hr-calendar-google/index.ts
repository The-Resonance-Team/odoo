// Public entry point: pure ports of Odoo 20 hr_calendar_google behavior (Google
// working-location parsing, the hr.work.location sync plan and the current-week
// search window). Implementation lives in lib/ and is private
// (packages/README.md). Network calls, ORM writes and the cron are not ported;
// docs/diff/hr-calendar-google.md maps every method to ported, gap or out of
// scope.

export type { DayField, WorkLocationRef, WorkLocationType } from './lib/work-location';
export { DAYS, dayFieldForDate } from './lib/work-location';

export type {
  GoogleEventStart,
  GoogleWorkingLocationEvent,
  GoogleWorkingLocationProperties,
  ParsedWorkLocation,
  WorkingLocationGroup,
  WorkingLocationPartition,
} from './lib/google-working-location';
export {
  DEFAULT_WORK_LOCATION_LABELS,
  getEventStartDate,
  getWorkingLocationData,
  groupWorkingLocationEvents,
  isWorkingLocationEvent,
  partitionWorkingLocationEvents,
} from './lib/google-working-location';

export type {
  ExistingWorkLocation,
  WorkingLocationSyncInput,
  WorkingLocationSyncPlan,
} from './lib/employee-location-sync';
export { planWorkingLocationSync, workLocationKey } from './lib/employee-location-sync';

export type { WeekRange, WorkingLocationSearchParams } from './lib/week-range';
export {
  buildWorkingLocationSearchParams,
  computeWeekRange,
  normalizeLangWeekStart,
} from './lib/week-range';
