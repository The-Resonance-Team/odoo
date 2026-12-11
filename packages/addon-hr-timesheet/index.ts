export type {
  CalendarDisplayNameValues,
  DisplayNameValues,
  PartnerComputeValues,
  ProjectComputeValues,
  ReadonlyTimesheetValues,
  TaskComputeValues,
  UserComputeValues,
} from './lib/line-computes';

export {
  computeCalendarDisplayName,
  computeDepartmentId,
  computeDisplayName,
  computeEncodingUomId,
  computeMessagePartnerIds,
  computePartnerId,
  computeProjectId,
  computeReadonlyTimesheet,
  computeTaskId,
  computeUserId,
} from './lib/line-computes';

export type { ConvertHoursToDaysValues } from './lib/units';

export {
  convertHoursToDays,
  defaultUser,
  getTimesheetTimeDay,
  hourlyCost,
  isTimesheetEncodeUomDay,
  isUpdatableTimesheet,
  splitAmountFname,
} from './lib/units';

export type {
  AnalyticPlan,
  Applicability,
  ApplicabilityContext,
  ApplicabilityRule,
  RelevantPlan,
} from './lib/analytic-applicability';

export {
  getApplicability,
  getApplicabilityScore,
  getRelevantPlans,
  TIMESHEET_BUSINESS_DOMAIN,
} from './lib/analytic-applicability';

export type { CalendarEmployeeFilter, CalendarEmployeeFilterValues } from './lib/calendar-employee';

export { resolveCalendarEmployeeFilter } from './lib/calendar-employee';

export type { EmployeeDisplayNameValues, EmployeeUnlinkValues } from './lib/hr-employee';

export {
  checkEmployeeUnlinkAllowed,
  computeEmployeeDisplayName,
  computeHasTimesheet,
  computeTimesheetActionCreate,
  EMPLOYEE_HAS_TIMESHEET_MESSAGE,
} from './lib/hr-employee';

export type {
  AllowTimesheetsValues,
  ProjectDisplayNameValues,
  RemainingHours,
  RemainingHoursValues,
  TimesheetStat,
  TimesheetStatValues,
  TimesheetTimeRow,
  TotalTimesheetTimeValues,
} from './lib/project-timesheet';

export {
  computeAllowTimesheets,
  computeEncodeUomInDays,
  computeIsInternalProject,
  computeProjectDisplayName,
  computeRemainingHours,
  computeTimesheetEncodeUomId,
  computeTimesheetStatValues,
  computeTotalTimesheetTime,
} from './lib/project-timesheet';

export type {
  AllowTimesheetValues,
  AnalyticAccountProjectVals,
  AnalyticAccountValsDefaults,
  TemplateToggleValues,
} from './lib/project-timesheet-checks';

export {
  checkAllowTimesheet,
  needsAnalyticAccountOnTemplateToggle,
  selectAnalyticAccountVals,
} from './lib/project-timesheet-checks';

export type {
  ChildTaskHours,
  ProgressHours,
  RemainingHoursInput,
  TaskRootCandidate,
  TaskTimesheetLine,
  TaskTimesheetTotals,
} from './lib/task-timesheet';

// The task computes mirror the project ones by name in Odoo; the two that
// collide (allow_timesheets, remaining_hours) are exported with a Task prefix.
export {
  checkProjectRoot,
  computeAllowTimesheets as computeTaskAllowTimesheets,
  computeEffectiveHours,
  computeProgressHours,
  computeRemainingHours as computeTaskRemainingHours,
  computeRemainingHoursPercentage,
  computeSubtaskEffectiveHours,
  computeTaskTimesheetTotals,
  computeTotalHoursSpent,
} from './lib/task-timesheet';

export type { AllocatedHoursExtraction } from './lib/task-allocated-hours';

export { extractAllocatedHours } from './lib/task-allocated-hours';
