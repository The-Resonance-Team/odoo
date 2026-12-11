// Pure ports of the resource.calendar.leaves timesheet generation of
// project_timesheet_holidays.
// Source: odoo-old/addons/project_timesheet_holidays/models/resource_calendar_leaves.py
//   _timesheet_create_lines       :121-192
//   _timesheet_prepare_line_values:194-207 (timesheet-values.ts)
//   _generate_timesheeets         :209-212
//   _generate_public_time_off_timesheets :214-246
//   _get_overlapping_hr_leaves    :248-260
//   write (regeneration subset)   :268-286
// The read groups, searches, creates and unlinks stay in the caller.

import type { WorkTimePerDay } from './calendar-leaves';
import type { DomainLeaf } from './leave-timesheets';
import {
  prepareGlobalLeaveTimesheetValues,
  type GlobalLeaveEmployeeRef,
  type GlobalLeaveTimesheetValues,
} from './timesheet-values';

export interface GlobalLeaveGenerationValues {
  /** `resource_id`; a resource-specific leave generates nothing. */
  readonly resourceId: bigint | null;
  readonly internalProjectId: bigint | null;
  readonly leaveTimesheetTaskId: bigint | null;
}

/**
 * `_generate_timesheeets` (:209-212): only company-wide leaves generate
 * timesheets, and only for companies that have an internal project and a time
 * off task.
 */
export function shouldGenerateGlobalLeaveTimesheets(values: GlobalLeaveGenerationValues): boolean {
  return (
    values.resourceId === null &&
    values.internalProjectId !== null &&
    values.leaveTimesheetTaskId !== null
  );
}

/**
 * `_timesheet_create_lines` company filter (:129): the leaves' companies, or
 * the allowed companies when the leaves have none.
 */
export function getTimesheetCompanyIds(values: {
  readonly leaveCompanyIds: readonly bigint[];
  readonly allowedCompanyIds: readonly bigint[];
}): readonly bigint[] {
  return values.leaveCompanyIds.length > 0 ? values.leaveCompanyIds : values.allowedCompanyIds;
}

/**
 * The [min, max] day window of the work hours data (:140-150). It keeps
 * Odoo's branch order, including the `elif` that stops checking the maximum
 * once a day is below the minimum: only the iteration order of the data
 * matters. Returns null when there is no day.
 */
export function getWorkHoursDateRange(
  workHoursData: WorkTimePerDay,
): { readonly minDate: string; readonly maxDate: string } | null {
  let minDate: string | null = null;
  let maxDate: string | null = null;
  for (const byLeave of workHoursData.values()) {
    for (const byResource of byLeave.values()) {
      for (const entries of byResource.values()) {
        for (const [day] of entries) {
          if (minDate === null && maxDate === null) {
            minDate = day;
            maxDate = day;
          } else if (minDate !== null && day < minDate) {
            minDate = day;
          } else if (maxDate !== null && day > maxDate) {
            maxDate = day;
          }
        }
      }
    }
  }
  return minDate === null || maxDate === null ? null : { minDate, maxDate };
}

export interface CalendarGlobalLeavePlanInput {
  readonly leaves: readonly { readonly id: bigint; readonly calendarId: bigint | null }[];
  /** `hr.employee._read_group` by calendar, company-filtered by the caller. */
  readonly employeesByCalendar: ReadonlyMap<bigint, readonly GlobalLeaveEmployeeRef[]>;
  readonly workHoursData: WorkTimePerDay;
  /** Validated time off ranges (inclusive days) of each employee. */
  readonly holidaysByEmployee: ReadonlyMap<
    bigint,
    readonly (readonly [from: string, to: string])[]
  >;
}

/**
 * `_timesheet_create_lines` (:121-192): a public holiday day creates one line
 * per employee of the calendar, unless the employee already has a validated
 * time off covering that day. A calendar leave generates for every calendar
 * with employees; a calendar-specific leave only for its own calendar.
 */
export function planCalendarGlobalLeaveTimesheetValues(
  input: CalendarGlobalLeavePlanInput,
): readonly GlobalLeaveTimesheetValues[] {
  const values: GlobalLeaveTimesheetValues[] = [];
  const appendFor = (
    employees: readonly GlobalLeaveEmployeeRef[],
    workHoursList: readonly (readonly [day: string, hours: number])[],
    leaveId: bigint,
  ): void => {
    for (const employee of employees) {
      const holidays = input.holidaysByEmployee.get(employee.id);
      workHoursList.forEach(([dayDate, workHoursCount], index) => {
        const covered =
          holidays !== undefined && holidays.some(([from, to]) => from <= dayDate && to >= dayDate);
        if (covered) return;
        values.push(
          prepareGlobalLeaveTimesheetValues({
            index,
            total: workHoursList.length,
            globalLeaveId: leaveId,
            dayDate,
            workHoursCount,
            employee,
          }),
        );
      });
    }
  };
  for (const leave of input.leaves) {
    if (leave.calendarId === null) {
      for (const [calendarId, employees] of input.employeesByCalendar) {
        appendFor(
          employees,
          input.workHoursData.get(calendarId)?.get(leave.id)?.get(null) ?? [],
          leave.id,
        );
      }
    } else {
      appendFor(
        input.employeesByCalendar.get(leave.calendarId) ?? [],
        input.workHoursData.get(leave.calendarId)?.get(leave.id)?.get(null) ?? [],
        leave.id,
      );
    }
  }
  return values;
}

export interface PublicHolidayEmployeeRef extends GlobalLeaveEmployeeRef {
  /** `resource_calendar_id`. */
  readonly resourceCalendarId: bigint | null;
}

export interface PublicHolidayPlanInput {
  readonly leaves: readonly { readonly id: bigint; readonly calendarId: bigint | null }[];
  readonly employees: readonly PublicHolidayEmployeeRef[];
  readonly workHoursData: WorkTimePerDay;
  /** `date:array_agg` of the existing public holiday timesheets, per employee. */
  readonly timesheetDatesByEmployee: ReadonlyMap<bigint, readonly string[]>;
}

/**
 * `_generate_public_time_off_timesheets` (:214-246): a calendar-specific
 * holiday only applies to the employees of that calendar, a company-wide one
 * to each employee's own calendar; a day that already has a public holiday
 * timesheet for the employee is skipped.
 */
export function planPublicHolidayTimesheetValues(
  input: PublicHolidayPlanInput,
): readonly GlobalLeaveTimesheetValues[] {
  const values: GlobalLeaveTimesheetValues[] = [];
  for (const leave of input.leaves) {
    for (const employee of input.employees) {
      if (leave.calendarId !== null && employee.resourceCalendarId !== leave.calendarId) {
        continue;
      }
      const calendarId = leave.calendarId ?? employee.resourceCalendarId;
      if (calendarId === null) continue;
      const workHoursList = input.workHoursData.get(calendarId)?.get(leave.id)?.get(null) ?? [];
      const existingDates = new Set(input.timesheetDatesByEmployee.get(employee.id) ?? []);
      workHoursList.forEach(([dayDate, workHoursCount], index) => {
        if (existingDates.has(dayDate)) return;
        values.push(
          prepareGlobalLeaveTimesheetValues({
            index,
            total: workHoursList.length,
            globalLeaveId: leave.id,
            dayDate,
            workHoursCount,
            employee,
          }),
        );
      });
    }
  }
  return values;
}

export interface GlobalLeaveRef {
  readonly id: bigint;
  readonly companyId: bigint | null;
  readonly dateFrom: Date;
  readonly dateTo: Date;
  readonly calendarId: bigint | null;
}

/**
 * `_get_overlapping_hr_leaves` (:248-260): the search domain of the validated
 * leaves of the holiday's company that overlap it, restricted to its calendar
 * (or no calendar) when it has one. `extraDomain` is the caller's additional
 * filter (the write adds a calendar exclusion).
 */
export function getOverlappingHrLeavesDomain(
  globalLeave: GlobalLeaveRef,
  extraDomain: readonly DomainLeaf[] = [],
): readonly DomainLeaf[] {
  const domain: DomainLeaf[] = [...extraDomain];
  domain.push(
    ['company_id', '=', globalLeave.companyId],
    ['date_from', '<=', globalLeave.dateTo],
    ['date_to', '>=', globalLeave.dateFrom],
    ['state', '=', 'validate'],
  );
  if (globalLeave.calendarId !== null) {
    domain.push(['resource_calendar_id', 'in', [false, globalLeave.calendarId]]);
  }
  return domain;
}

export interface GlobalLeaveWriteRef {
  readonly id: bigint;
  readonly dateFrom: Date;
  readonly dateTo: Date;
  readonly calendarId: bigint | null;
}

export interface GlobalLeaveWriteValues {
  /** A value is only compared when it is given (Odoo's `is not None`). */
  readonly dateFrom?: Date | null;
  readonly dateTo?: Date | null;
  /** `'calendar_id' in vals` (the outer guard). */
  readonly hasCalendarId?: boolean;
  /** `vals['calendar_id']`: null is Odoo False, undefined an absent key. */
  readonly calendarId?: bigint | null;
}

/**
 * `write` (:269-273): the leaves whose timesheets are regenerated. The
 * outer guard needs a date value or a `calendar_id` key; inside it, an
 * absent `calendar_id` matches every leave (Odoo's `calendar_id is None`),
 * while a present one only matches leaves whose calendar differs: Odoo
 * compares `r.calendar_id.id`, False for an empty recordset, so a leave
 * without a calendar does not match `calendar_id: False`.
 */
export function selectGlobalLeavesToRegenerate(
  leaves: readonly GlobalLeaveWriteRef[],
  vals: GlobalLeaveWriteValues,
): readonly bigint[] {
  const dateFrom = vals.dateFrom ?? null;
  const dateTo = vals.dateTo ?? null;
  const calendarId = vals.calendarId;
  if (dateFrom === null && dateTo === null && !vals.hasCalendarId) return [];
  return leaves
    .filter(
      (leave) =>
        (dateFrom !== null && leave.dateFrom.getTime() !== dateFrom.getTime()) ||
        (dateTo !== null && leave.dateTo.getTime() !== dateTo.getTime()) ||
        calendarId === undefined ||
        leave.calendarId !== calendarId,
    )
    .map((leave) => leave.id);
}
