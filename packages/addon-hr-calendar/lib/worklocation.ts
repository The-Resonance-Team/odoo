// Pure ports of the hr_calendar work-location helpers.
// Sources (pinned 67611077d3ee):
//   odoo-old/addons/hr/models/hr_employee_location.py:7  (DAYS)
//   odoo-old/addons/hr_calendar/models/hr_employee.py:14-50  (_get_worklocation)
//   odoo-old/addons/hr_calendar/models/res_partner.py:255-259 (get_worklocation)
//   odoo-old/addons/hr_calendar/wizard/homework_location_wizard.py:21-48
// ORM searches, recordsets and writes stay in the caller; docs/diff/hr-calendar.md
// marks the wizard write methods out of scope.

import type { CalendarDate } from '@odoo/addon-resource';

import type { DomainLeaf } from './schedule';
import { weekdayIndex } from './timezone';

/** hr_employee_location.py:7: the day fields of hr.employee and hr.employee.location. */
export const DAYS = [
  'monday_location_id',
  'tuesday_location_id',
  'wednesday_location_id',
  'thursday_location_id',
  'friday_location_id',
  'saturday_location_id',
  'sunday_location_id',
] as const;

export type DayField = (typeof DAYS)[number];

/** One hr.work.location reference; null stands for Odoo's empty recordset (False). */
export interface WorkLocationRef {
  readonly id: number | null;
  readonly name: string | null;
  readonly locationType: string | null;
}

export interface WorkLocationEmployee {
  readonly id: number;
  readonly userId: number | null;
  readonly userPartnerId: number | null;
  readonly workContactId: number | null;
  readonly name: string | null;
  /** employee[day] for every DAYS entry. */
  readonly locations: Readonly<Record<DayField, WorkLocationRef>>;
}

export interface WorkLocationException {
  readonly id: number;
  readonly employeeId: number;
  readonly date: CalendarDate;
  readonly workLocationName: string | null;
  readonly workLocationId: number | null;
  readonly workLocationType: string | null;
}

export interface WorkLocationDayValue {
  readonly locationType: string | null;
  readonly locationName: string | null;
  readonly workLocationId: number | null;
}

export interface WorkLocationExceptionValue {
  readonly hrEmployeeLocationId: number;
  readonly locationType: string | null;
  readonly locationName: string | null;
  readonly workLocationId: number | null;
}

/**
 * One entry of _get_worklocation's dict (hr_employee.py:17-29, :39-44). Odoo
 * returns a flat dict keyed by `user_id`, `employee_id`, `partner_id`,
 * `employee_name`, the DAYS field names and `exceptions`; the port nests the
 * days and the exceptions by date.
 */
export interface WorkLocationInfo {
  readonly userId: number | null;
  readonly employeeId: number;
  readonly partnerId: number | null;
  readonly employeeName: string | null;
  readonly days: Readonly<Record<DayField, WorkLocationDayValue>>;
  readonly exceptions?: Readonly<Record<CalendarDate, WorkLocationExceptionValue>>;
}

/**
 * The hr.employee.location search of _get_worklocation (hr_employee.py:31-35):
 * the exceptions of the employees within [startDate, endDate].
 */
export function getWorklocationExceptionsDomain(
  employeeIds: readonly number[],
  startDate: CalendarDate,
  endDate: CalendarDate,
): DomainLeaf[] {
  return [
    ['employee_id', 'in', [...employeeIds]],
    ['date', '>=', startDate],
    ['date', '<=', endDate],
  ];
}

/**
 * _get_worklocation (hr_employee.py:14-50): each employee's weekly location
 * per day plus the exceptional locations of the period, keyed by date. The
 * search of the exceptions is the caller's; `partner_id` is the user partner
 * or the work contact. An exception of an employee outside `employees` is
 * ignored; Odoo's defaultdict would create a partial entry, which the search
 * domain makes unreachable.
 */
export function getWorklocation(
  employees: readonly WorkLocationEmployee[],
  exceptions: readonly WorkLocationException[],
): Map<number, WorkLocationInfo> {
  const exceptionsByEmployee = new Map<number, Record<CalendarDate, WorkLocationExceptionValue>>();
  for (const exception of exceptions) {
    let byDate = exceptionsByEmployee.get(exception.employeeId);
    if (!byDate) {
      byDate = {};
      exceptionsByEmployee.set(exception.employeeId, byDate);
    }
    byDate[exception.date] = {
      hrEmployeeLocationId: exception.id,
      locationType: exception.workLocationType,
      locationName: exception.workLocationName,
      workLocationId: exception.workLocationId,
    };
  }

  const result = new Map<number, WorkLocationInfo>();
  for (const employee of employees) {
    const days = {} as Record<DayField, WorkLocationDayValue>;
    for (const day of DAYS) {
      const location = employee.locations[day];
      days[day] = {
        locationType: location.locationType,
        locationName: location.name,
        workLocationId: location.id,
      };
    }
    const employeeExceptions = exceptionsByEmployee.get(employee.id);
    result.set(employee.id, {
      userId: employee.userId,
      employeeId: employee.id,
      partnerId: employee.userPartnerId ? employee.userPartnerId : employee.workContactId,
      employeeName: employee.name,
      days,
      ...(employeeExceptions ? { exceptions: employeeExceptions } : {}),
    });
  }
  return result;
}

export interface WorklocationCandidate {
  readonly id: number;
  readonly workContactId: number | null;
  readonly companyId: number | null;
}

/**
 * The hr.employee search of res.partner.get_worklocation (res_partner.py:256-258):
 * work contacts in the partners, of the current company. Returns the ids in
 * the caller's record order.
 */
export function findWorklocationEmployeeIds(
  partnerIds: readonly number[],
  companyId: number | null,
  employees: readonly WorklocationCandidate[],
): number[] {
  const partners = new Set(partnerIds);
  return employees
    .filter(
      (employee) =>
        employee.workContactId !== null &&
        partners.has(employee.workContactId) &&
        employee.companyId === companyId,
    )
    .map((employee) => employee.id);
}

export interface EmployeeLocationInfoInput {
  /** homework.location.wizard employee_id. */
  readonly employeeId: number | null;
  /** env.context.get('default_employee_id'). */
  readonly contextDefaultEmployeeId: number | null;
  /** env.user.employee_id. */
  readonly currentUserEmployeeId: number | null;
  readonly date: CalendarDate;
  /** hr.employee.location ids matching (date, employee_id). */
  readonly existingExceptionIds: readonly number[];
}

export interface EmployeeLocationInfo {
  readonly employeeId: number | null;
  readonly exceptionIds: readonly number[];
  readonly dayField: DayField;
}

/**
 * get_employee_location_info (homework_location_wizard.py:37-48): the employee
 * from the wizard, the context default or the current user; the exception of
 * that date; and the weekly day field of the date's weekday. The search itself
 * is the caller's. Odoo raises on a missing date (`None.weekday()`); the port
 * requires one.
 */
export function getEmployeeLocationInfo(input: EmployeeLocationInfoInput): EmployeeLocationInfo {
  const defaultEmployeeId = input.contextDefaultEmployeeId || input.currentUserEmployeeId;
  const employeeId = input.employeeId || defaultEmployeeId || null;
  return {
    employeeId,
    exceptionIds: [...input.existingExceptionIds],
    dayField: DAYS[weekdayIndex(input.date)],
  };
}

const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

/**
 * _compute_day_week_string (homework_location_wizard.py:21-24):
 * tools.format_date(env, date, date_format='EEEE'), the English weekday name
 * (translations are not applied), and '' without a date.
 */
export function computeDayWeekString(date: CalendarDate | null): string {
  return date === null ? '' : WEEKDAY_NAMES[weekdayIndex(date)];
}
