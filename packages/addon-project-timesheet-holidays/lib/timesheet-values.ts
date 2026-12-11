// Pure ports of the timesheet line values of project_timesheet_holidays.
// Source: odoo-old/addons/project_timesheet_holidays/models/
//   hr_leave.py:80-93                _timesheet_prepare_line_values
//   resource_calendar_leaves.py:194-207 _timesheet_prepare_line_values
// The create calls and the recordsets stay in the caller: every function here
// takes ids and returns a plain values object.

/** The employee fields the leave values read. */
export interface TimesheetEmployeeRef {
  readonly id: bigint;
  readonly userId: bigint | null;
}

/** The project fields the leave values read. */
export interface TimesheetProjectRef {
  readonly id: bigint;
  readonly accountId: bigint | null;
  readonly companyId: bigint | null;
}

/** The task fields the leave values read. */
export interface TimesheetTaskRef {
  readonly id: bigint;
  readonly companyId: bigint | null;
}

/** The employee fields the public holiday values read. */
export interface GlobalLeaveEmployeeRef extends TimesheetEmployeeRef {
  readonly companyId: bigint | null;
  /** `company_id.internal_project_id`. */
  readonly internalProjectId: bigint | null;
  /** `company_id.leave_timesheet_task_id`. */
  readonly leaveTimesheetTaskId: bigint | null;
  /** `company_id.internal_project_id.account_id`. */
  readonly internalProjectAccountId: bigint | null;
}

/**
 * The name of both prepare methods: `_("Time Off (%(index)s/%(total)s)")`
 * with a one-based index.
 */
export function formatTimesheetName(index: number, total: number): string {
  return `Time Off (${index + 1}/${total})`;
}

export interface LeaveTimesheetValuesInput {
  readonly index: number;
  readonly total: number;
  readonly leaveId: bigint;
  readonly dayDate: string;
  readonly workHoursCount: number;
  readonly employee: TimesheetEmployeeRef;
  readonly project: TimesheetProjectRef;
  readonly task: TimesheetTaskRef;
}

export interface LeaveTimesheetValues {
  readonly name: string;
  readonly projectId: bigint;
  readonly taskId: bigint;
  readonly accountId: bigint | null;
  readonly unitAmount: number;
  readonly userId: bigint | null;
  readonly date: string;
  readonly holidayId: bigint;
  readonly employeeId: bigint;
  readonly companyId: bigint | null;
}

/**
 * `hr.leave._timesheet_prepare_line_values` (hr_leave.py:80-93): the time off
 * line values. The company is the task's, falling back on the project's
 * (`task.company_id or project.company_id`).
 */
export function prepareLeaveTimesheetValues(
  input: LeaveTimesheetValuesInput,
): LeaveTimesheetValues {
  return {
    name: formatTimesheetName(input.index, input.total),
    projectId: input.project.id,
    taskId: input.task.id,
    accountId: input.project.accountId,
    unitAmount: input.workHoursCount,
    userId: input.employee.userId,
    date: input.dayDate,
    holidayId: input.leaveId,
    employeeId: input.employee.id,
    companyId: input.task.companyId ?? input.project.companyId,
  };
}

export interface GlobalLeaveTimesheetValuesInput {
  readonly index: number;
  readonly total: number;
  readonly globalLeaveId: bigint;
  readonly dayDate: string;
  readonly workHoursCount: number;
  readonly employee: GlobalLeaveEmployeeRef;
}

export interface GlobalLeaveTimesheetValues {
  readonly name: string;
  readonly projectId: bigint | null;
  readonly taskId: bigint | null;
  readonly accountId: bigint | null;
  readonly unitAmount: number;
  readonly userId: bigint | null;
  readonly date: string;
  readonly globalLeaveId: bigint;
  readonly employeeId: bigint;
  readonly companyId: bigint | null;
}

/**
 * `resource.calendar.leaves._timesheet_prepare_line_values`
 * (resource_calendar_leaves.py:194-207): the public holiday line values, all
 * project/task/account fields taken from the employee's company and the
 * company from the employee.
 */
export function prepareGlobalLeaveTimesheetValues(
  input: GlobalLeaveTimesheetValuesInput,
): GlobalLeaveTimesheetValues {
  return {
    name: formatTimesheetName(input.index, input.total),
    projectId: input.employee.internalProjectId,
    taskId: input.employee.leaveTimesheetTaskId,
    accountId: input.employee.internalProjectAccountId,
    unitAmount: input.workHoursCount,
    userId: input.employee.userId,
    date: input.dayDate,
    globalLeaveId: input.globalLeaveId,
    employeeId: input.employee.id,
    companyId: input.employee.companyId,
  };
}
