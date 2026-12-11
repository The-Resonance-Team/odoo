// Public entry point: pure ports of the Odoo 20 project_timesheet_holidays
// models. Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, searches, views, data, mail templates and DML are not ported;
// docs/diff/project-timesheet-holidays.md maps every method to ported, partly
// ported, out of scope or unknown.

export type {
  CalendarLeave,
  CalendarLeaveData,
  CalendarLeaveRef,
  CalendarRef,
  LeaveGroup,
  WorkInterval,
  WorkTimeCalendarEntries,
  WorkTimeDayEntries,
  WorkTimePerDay,
  WorkTimePerDayInput,
} from './lib/calendar-leaves';

export {
  computeWorkTimePerDay,
  getResourceCalendarIds,
  mergeCalendarLeaveData,
} from './lib/calendar-leaves';

export type {
  GlobalLeaveEmployeeRef,
  GlobalLeaveTimesheetValues,
  GlobalLeaveTimesheetValuesInput,
  LeaveTimesheetValues,
  LeaveTimesheetValuesInput,
  TimesheetEmployeeRef,
  TimesheetProjectRef,
  TimesheetTaskRef,
} from './lib/timesheet-values';

export {
  formatTimesheetName,
  prepareGlobalLeaveTimesheetValues,
  prepareLeaveTimesheetValues,
} from './lib/timesheet-values';

export type {
  DatedLeaveRef,
  DomainLeaf,
  LeaveTimesheetGenerationValues,
  LeaveTimesheetPlanInput,
  LeaveTimesheetRemovalRef,
  LeaveVersionRef,
  LeaveWorkPlan,
  LeaveWorkPlanInput,
  LeaveWorkPlanLeave,
  RequestUnit,
  SingleDayHoursValues,
} from './lib/leave-timesheets';

export {
  computeSingleDayFlexibleHours,
  getLeaveDateRange,
  getMissingGlobalLeaveSearchDomain,
  planLeaveTimesheetValues,
  planLeaveWorkHours,
  planZeroDayTimesheetRemoval,
  shouldGenerateLeaveTimesheets,
} from './lib/leave-timesheets';

export type {
  CalendarGlobalLeavePlanInput,
  GlobalLeaveGenerationValues,
  GlobalLeaveRef,
  GlobalLeaveWriteRef,
  GlobalLeaveWriteValues,
  PublicHolidayEmployeeRef,
  PublicHolidayPlanInput,
} from './lib/public-holiday-timesheets';

export {
  getOverlappingHrLeavesDomain,
  getTimesheetCompanyIds,
  getWorkHoursDateRange,
  planCalendarGlobalLeaveTimesheetValues,
  planPublicHolidayTimesheetValues,
  selectGlobalLeavesToRegenerate,
  shouldGenerateGlobalLeaveTimesheets,
} from './lib/public-holiday-timesheets';

export type {
  DepartureTimesheetClearValues,
  EmployeeWritePlan,
  EmployeeWriteRef,
  EmployeeWriteValues,
  FutureHolidayEmployee,
  FutureHolidayPlanInput,
  FutureHolidayTimesheetLine,
} from './lib/employee-timesheets';

export {
  departureTimesheetClearValues,
  planEmployeeCreate,
  planEmployeeWrite,
  planFuturePublicHolidayTimesheetValues,
  selectFutureHolidayTimesheets,
} from './lib/employee-timesheets';

export type {
  TimesheetLeaveRef,
  TimesheetRedirectAction,
  TimesheetUnlinkCheck,
  TimesheetUnlinkValues,
} from './lib/timesheet-checks';

export {
  checkTimesheetCreate,
  checkTimesheetUnlink,
  checkTimesheetWrite,
  computeTimesheetReadonly,
  getTimesheetRedirectAction,
  isReadonlyTimesheet,
  TIMESHEET_LEAVE_UNLINK_ERROR,
  TIMESHEET_LEAVE_WRITE_ERROR,
  TIMESHEET_PUBLIC_HOLIDAY_UNLINK_ERROR,
  TIMESHEET_PUBLIC_HOLIDAY_WRITE_ERROR,
} from './lib/timesheet-checks';

export type { IsTimeoffTaskSearch } from './lib/timeoff-task';

export {
  computeIsTimeoffTask,
  computeLeaveTypesCount,
  searchIsTimeoffTask,
} from './lib/timeoff-task';

export type { TimeoffTaskValues } from './lib/company-settings';

export {
  onchangeInternalProject,
  onchangeTimesheetTask,
  planTimeoffTaskCreation,
} from './lib/company-settings';
