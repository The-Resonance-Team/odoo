// Pure ports of the hr.employee public holiday timesheet hooks of
// project_timesheet_holidays.
// Source: odoo-old/addons/project_timesheet_holidays/models/
//   hr_employee.py:11-85 (create :11-21, write :23-44, delete :46-49, create :51-85)
//   hr_employee_departure.py:7-11 (action_register)
// The searches, creates, writes and unlinks stay in the caller.

import type { CalendarLeave, WorkTimeCalendarEntries } from './calendar-leaves';
import { unionById } from './shared';
import {
  prepareGlobalLeaveTimesheetValues,
  type GlobalLeaveEmployeeRef,
  type GlobalLeaveTimesheetValues,
} from './timesheet-values';

export interface EmployeeWriteRef {
  readonly id: bigint;
  readonly active: boolean;
}

export interface EmployeeWriteValues {
  readonly active?: boolean;
  readonly resourceCalendarId?: boolean;
}

export interface EmployeeWritePlan {
  /** A salary simulation skips every future holiday timesheet handling. */
  readonly skip: boolean;
  /** Drop the future public holiday timesheets of the employees. */
  readonly deleteFuture: boolean;
  /** Employees to regenerate the future public holiday timesheets for. */
  readonly regenerateEmployeeIds: readonly bigint[];
}

/**
 * `write` (:23-44): archiving deletes the future holiday timesheets,
 * unarchiving creates them for the employees that were inactive, and a
 * calendar change deletes then recreates them. The delete/create calls and the
 * base write are the caller's.
 */
export function planEmployeeWrite(input: {
  readonly vals: EmployeeWriteValues;
  readonly employees: readonly EmployeeWriteRef[];
  readonly salarySimulation: boolean;
}): EmployeeWritePlan {
  const { vals, employees } = input;
  if (input.salarySimulation) {
    return { skip: true, deleteFuture: false, regenerateEmployeeIds: [] };
  }
  if (Object.hasOwn(vals, 'active')) {
    if (vals.active) {
      return {
        skip: false,
        deleteFuture: false,
        regenerateEmployeeIds: employees.filter((employee) => !employee.active).map((e) => e.id),
      };
    }
    return { skip: false, deleteFuture: true, regenerateEmployeeIds: [] };
  }
  if (Object.hasOwn(vals, 'resourceCalendarId')) {
    return {
      skip: false,
      deleteFuture: true,
      regenerateEmployeeIds: employees.map((employee) => employee.id),
    };
  }
  return { skip: false, deleteFuture: false, regenerateEmployeeIds: [] };
}

/**
 * `create` (:11-21): a salary simulation creates no future holiday
 * timesheets; otherwise every created employee gets them.
 */
export function planEmployeeCreate(input: {
  readonly salarySimulation: boolean;
  readonly employees: readonly EmployeeWriteRef[];
}): readonly bigint[] {
  return input.salarySimulation ? [] : input.employees.map((employee) => employee.id);
}

export interface FutureHolidayTimesheetLine {
  readonly id: bigint;
  readonly globalLeaveId: bigint | null;
  /** Calendar day of `date`. */
  readonly date: string;
  readonly employeeId: bigint;
}

/**
 * `_delete_future_public_holidays_timesheets` (:46-49): the public holiday
 * timesheets of the employees from today on. Odoo compares the Date field to
 * the `'today'` domain value; the caller passes today's day.
 */
export function selectFutureHolidayTimesheets(input: {
  readonly lines: readonly FutureHolidayTimesheetLine[];
  readonly today: string;
  readonly employeeIds: readonly bigint[];
}): readonly bigint[] {
  const employees = new Set(input.employeeIds);
  return input.lines
    .filter(
      (line) =>
        line.globalLeaveId !== null && line.date >= input.today && employees.has(line.employeeId),
    )
    .map((line) => line.id);
}

export interface FutureHolidayEmployee extends GlobalLeaveEmployeeRef {
  readonly active: boolean;
  /** `resource_calendar_id`; required in Odoo, a null one gets no lines. */
  readonly resourceCalendarId: bigint | null;
}

export interface FutureHolidayPlanInput {
  readonly employees: readonly FutureHolidayEmployee[];
  /** `calendar.global_leave_ids` per calendar. */
  readonly calendarGlobalLeaves: ReadonlyMap<bigint, readonly CalendarLeave[]>;
  /**
   * Company-wide leaves per company, pre-filtered by the caller to
   * `calendar_id = False`, `resource_id = False` and `date_from >= today`
   * (Odoo's read group); this plan does not filter them again.
   */
  readonly companyGlobalLeaves: ReadonlyMap<bigint | null, readonly CalendarLeave[]>;
  /**
   * `global_leaves._work_time_per_day(calendar)` for one calendar and its
   * leaves. Odoo caches it per (calendar, company); this plan keeps the same
   * cache and calls the function once per pair.
   */
  readonly workTimePerDay: (
    calendarId: bigint,
    leaves: readonly CalendarLeave[],
  ) => WorkTimeCalendarEntries;
  /** `fields.Datetime.today()`: calendar leaves before it are ignored. */
  readonly today: Date;
}

/**
 * `_create_future_public_holidays_timesheets` (:51-85): for each active
 * employee, the calendar's future public holidays (filtered to
 * `date_from >= today`) plus the company-wide ones, one line per worked day,
 * with the work hours cached per (calendar, company). The caller pre-filters
 * `companyGlobalLeaves` to `calendar_id = False`, `resource_id = False` and
 * `date_from >= today` (Odoo's read group); this plan does not filter them.
 */
export function planFuturePublicHolidayTimesheetValues(
  input: FutureHolidayPlanInput,
): readonly GlobalLeaveTimesheetValues[] {
  const values: GlobalLeaveTimesheetValues[] = [];
  const cache = new Map<
    string,
    { leaves: readonly CalendarLeave[]; workHours: WorkTimeCalendarEntries }
  >();
  for (const employee of input.employees) {
    if (!employee.active) continue;
    const calendarId = employee.resourceCalendarId;
    if (calendarId === null) continue;
    const key = `${calendarId}:${employee.companyId ?? 'null'}`;
    let cached = cache.get(key);
    if (!cached) {
      const leaves = unionById(
        (input.calendarGlobalLeaves.get(calendarId) ?? []).filter(
          (leave) => leave.dateFrom >= input.today,
        ),
        input.companyGlobalLeaves.get(employee.companyId) ?? [],
      );
      cached = { leaves, workHours: input.workTimePerDay(calendarId, leaves) };
      cache.set(key, cached);
    }
    for (const leave of cached.leaves) {
      const workHoursList = cached.workHours.get(leave.id)?.get(null) ?? [];
      workHoursList.forEach(([dayDate, workHoursCount], index) => {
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

export interface DepartureTimesheetClearValues {
  readonly holidayId: null;
  readonly globalLeaveId: null;
}

/**
 * `hr.employee.departure.action_register` (hr_employee_departure.py:7-11):
 * the future timesheets are detached from their leave before the base
 * registration unlinks them.
 */
export function departureTimesheetClearValues(): DepartureTimesheetClearValues {
  return { holidayId: null, globalLeaveId: null };
}
