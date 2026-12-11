// Public entry point: pure ports of Odoo 20 hr_timesheet account.analytic.line
// computes and unit helpers. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, SQL grouping, the account move link,
// mail/chatter and DML are not ported; docs/diff/hr-timesheet-line.md maps
// every method.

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
