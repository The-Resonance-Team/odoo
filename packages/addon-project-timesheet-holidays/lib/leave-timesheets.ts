// Pure ports of the hr.leave timesheet generation of
// project_timesheet_holidays.
// Source: odoo-old/addons/project_timesheet_holidays/models/hr_leave.py
//   _generate_timesheets                 :17-78
//   _timesheet_prepare_line_values       :80-93 (timesheet-values.ts)
//   _check_missing_global_leave_timesheets :95-109
//   write (empty leave cleanup)          :144-153
// The searches, the create/unlink calls and the work time listing
// (_list_work_time_per_day) stay in the caller.

import { computeDateFromTo } from '@odoo/addon-hr-holidays';

import { calendarDayAt } from './tz';
import {
  prepareLeaveTimesheetValues,
  type LeaveTimesheetValues,
  type TimesheetEmployeeRef,
  type TimesheetProjectRef,
  type TimesheetTaskRef,
} from './timesheet-values';

export type RequestUnit = 'hour' | 'half_day' | 'day';

export interface LeaveTimesheetGenerationValues {
  /** `leave.employee_id.active`. */
  readonly employeeActive: boolean;
  /** An employee is set (`if not leave.employee_id: continue`). */
  readonly hasEmployee: boolean;
  readonly projectId: bigint | null;
  readonly taskId: bigint | null;
  /** `work_entry_type_id.count_as`. */
  readonly countAs: string;
}

/**
 * The guard of `_generate_timesheets` (:24-35): an active employee, a company
 * internal project and time off task, and a time type that is not working
 * time. Leaves that fail it generate no timesheet.
 */
export function shouldGenerateLeaveTimesheets(values: LeaveTimesheetGenerationValues): boolean {
  return (
    values.employeeActive &&
    values.hasEmployee &&
    values.projectId !== null &&
    values.taskId !== null &&
    values.countAs !== 'working_time'
  );
}

export interface SingleDayHoursValues {
  readonly requestUnit: RequestUnit;
  readonly requestHourFrom: number;
  readonly requestHourTo: number;
  readonly requestDateFromPeriod: string | null;
  readonly requestDateToPeriod: string | null;
  /** The version calendar's `hours_per_day`. */
  readonly hoursPerDay: number;
}

/**
 * The hours of a flexible single-day leave (:46-54): the explicit hours for an
 * hour request, half the day for a half day with equal periods, else one day.
 */
export function computeSingleDayFlexibleHours(values: SingleDayHoursValues): number {
  if (values.requestUnit === 'hour') {
    return values.requestHourTo - values.requestHourFrom;
  }
  if (
    values.requestUnit === 'half_day' &&
    values.requestDateFromPeriod === values.requestDateToPeriod
  ) {
    return values.hoursPerDay / 2;
  }
  return values.hoursPerDay;
}

export interface LeaveWorkPlanLeave {
  readonly id: bigint;
  /** `date_from`, naive UTC. */
  readonly dateFrom: Date;
  /** `date_to`, naive UTC. */
  readonly dateTo: Date;
  readonly requestUnit: RequestUnit;
  readonly requestHourFrom: number;
  readonly requestHourTo: number;
  /** `request_date_from` as a calendar day. */
  readonly requestDateFrom: string | null;
  readonly requestDateTo: string | null;
  readonly requestDateFromPeriod: string | null;
  readonly requestDateToPeriod: string | null;
}

export interface LeaveVersionRef {
  /** `_is_fully_flexible()`. */
  readonly fullyFlexible: boolean;
  /** `_is_flexible()`. */
  readonly flexible: boolean;
  readonly hoursPerDay: number;
}

export interface LeaveWorkPlanInput {
  readonly leave: LeaveWorkPlanLeave;
  /** The employee timezone (`employee._get_tz(request_date_from)`). */
  readonly tz: string | null;
  readonly version: LeaveVersionRef;
  /** `resource.calendar.leaves` linked to the leave, if any. */
  readonly mappedCalendarLeaveId: bigint | null;
  /** The ignored calendar leaves carried between leaves of one generation. */
  readonly ignoredCalendarLeaveIds: readonly bigint[];
}

export type LeaveWorkPlan =
  | { readonly kind: 'skip'; readonly reason: 'fully-flexible' | 'no-timezone' }
  | { readonly kind: 'single-day'; readonly day: string; readonly hours: number }
  | {
      readonly kind: 'range';
      /** The span passed to `_list_work_time_per_day`. */
      readonly dateFrom: Date;
      readonly dateTo: Date;
      readonly ignoredCalendarLeaveIds: readonly bigint[];
    };

function sameUtcDay(left: Date, right: Date): boolean {
  return left.toISOString().slice(0, 10) === right.toISOString().slice(0, 10);
}

/**
 * The work hours plan of one leave (:37-68): skipped for a fully flexible
 * version or without a timezone, a single day for a flexible version on one
 * day, else the span to list (the request days at full-day bounds for a day
 * request, the leave dates otherwise). The calendar leave linked to the leave
 * joins the ignored ones, so the work time is not counted twice.
 */
export function planLeaveWorkHours(input: LeaveWorkPlanInput): LeaveWorkPlan {
  const { leave, tz, version } = input;
  if (version.fullyFlexible) return { kind: 'skip', reason: 'fully-flexible' };
  if (!tz) return { kind: 'skip', reason: 'no-timezone' };
  if (version.flexible && sameUtcDay(leave.dateFrom, leave.dateTo)) {
    return {
      kind: 'single-day',
      day: calendarDayAt(leave.dateFrom, tz),
      hours: computeSingleDayFlexibleHours({
        requestUnit: leave.requestUnit,
        requestHourFrom: leave.requestHourFrom,
        requestHourTo: leave.requestHourTo,
        requestDateFromPeriod: leave.requestDateFromPeriod,
        requestDateToPeriod: leave.requestDateToPeriod,
        hoursPerDay: version.hoursPerDay,
      }),
    };
  }
  const ignoredCalendarLeaveIds = [...input.ignoredCalendarLeaveIds];
  if (input.mappedCalendarLeaveId !== null) {
    ignoredCalendarLeaveIds.push(input.mappedCalendarLeaveId);
  }
  let dateFrom = leave.dateFrom;
  let dateTo = leave.dateTo;
  if (leave.requestUnit === 'day' && leave.requestDateFrom && leave.requestDateTo) {
    // _generate_timesheets replaces the leave dates by the request days at
    // time.min/time.max in the employee timezone (:60-62). computeDateFromTo
    // does exactly that conversion when the day is treated as the whole
    // schedule ([0, 24]).
    const bounds = computeDateFromTo({
      requestUnit: 'day',
      countAs: 'absence',
      requestHourFrom: leave.requestHourFrom,
      requestHourTo: leave.requestHourTo,
      hasEmployee: true,
      getHoursForDate: () => [0, 24],
      requestDateFrom: leave.requestDateFrom,
      requestDateTo: leave.requestDateTo,
      requestDateFromPeriod: null,
      requestDateToPeriod: null,
      tz,
      hoursPerDay: version.hoursPerDay,
    });
    if (bounds.dateFrom && bounds.dateTo) {
      dateFrom = bounds.dateFrom;
      dateTo = bounds.dateTo;
    }
  }
  return { kind: 'range', dateFrom, dateTo, ignoredCalendarLeaveIds };
}

export interface LeaveTimesheetPlanInput {
  readonly leaveId: bigint;
  readonly employee: TimesheetEmployeeRef;
  readonly project: TimesheetProjectRef;
  readonly task: TimesheetTaskRef;
  /** `employee._list_work_time_per_day(...)[employee.id]`. */
  readonly workHoursData: readonly (readonly [day: string, hours: number])[];
}

/**
 * The values plan of `_generate_timesheets` (:69-70): one time off line per
 * (day, hours), numbered over the whole list.
 */
export function planLeaveTimesheetValues(
  input: LeaveTimesheetPlanInput,
): readonly LeaveTimesheetValues[] {
  return input.workHoursData.map(([dayDate, workHoursCount], index) =>
    prepareLeaveTimesheetValues({
      index,
      total: input.workHoursData.length,
      leaveId: input.leaveId,
      dayDate,
      workHoursCount,
      employee: input.employee,
      project: input.project,
      task: input.task,
    }),
  );
}

export interface LeaveTimesheetRemovalRef {
  /** `number_of_days`. */
  readonly numberOfDays: number;
  readonly timesheetIds: readonly bigint[];
}

/**
 * `write` (:144-153): a leave rewritten to zero days drops its timesheets
 * before they are unlinked.
 */
export function planZeroDayTimesheetRemoval(
  leaves: readonly LeaveTimesheetRemovalRef[],
): readonly bigint[] {
  const result: bigint[] = [];
  for (const leave of leaves) {
    if (leave.numberOfDays === 0 && leave.timesheetIds.length > 0) {
      result.push(...leave.timesheetIds);
    }
  }
  return result;
}

export interface DatedLeaveRef {
  readonly dateFrom: Date;
  readonly dateTo: Date;
}

/** `min(self.mapped('date_from'))` / `max(self.mapped('date_to'))` (:98-99). */
export function getLeaveDateRange(
  leaves: readonly DatedLeaveRef[],
): { readonly minDate: Date; readonly maxDate: Date } | null {
  if (leaves.length === 0) return null;
  let minDate = leaves[0].dateFrom;
  let maxDate = leaves[0].dateTo;
  for (const leave of leaves) {
    if (leave.dateFrom < minDate) minDate = leave.dateFrom;
    if (leave.dateTo > maxDate) maxDate = leave.dateTo;
  }
  return { minDate, maxDate };
}

/** Odoo's flat AND domain form. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/**
 * The search domain of `_check_missing_global_leave_timesheets` (:101-107)
 * for the given leave window: company-wide public holidays overlapping it, in
 * companies that have an internal project and a time off task.
 */
export function getMissingGlobalLeaveSearchDomain(range: {
  readonly minDate: Date;
  readonly maxDate: Date;
}): readonly DomainLeaf[] {
  return [
    ['resource_id', '=', false],
    ['date_to', '>=', range.minDate],
    ['date_from', '<=', range.maxDate],
    ['company_id.internal_project_id', '!=', false],
    ['company_id.leave_timesheet_task_id', '!=', false],
  ];
}
