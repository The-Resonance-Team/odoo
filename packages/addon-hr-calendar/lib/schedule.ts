// Pure port of the res.partner attendee schedule of hr_calendar.
// Source: odoo-old/addons/hr_calendar/models/res_partner.py (pinned
// 67611077d3ee)
//   _get_employees_from_attendees :19-25
//   _get_schedule                :27-93
// The ORM calls are inputs: employees, their version periods, resource and
// employee timezones and the resource.calendar work intervals are provider
// data, as in addon-hr-work-entry's calendar port.

import type { CalendarDate } from '@odoo/addon-resource';
import { Intervals } from '@odoo/addon-resource';

import { intersectAll } from './intervals';
import { combineWallDateAndTime, MAX_TIME, MIN_TIME } from './timezone';

/** One Odoo domain leaf, `(field, operator, value)`. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/**
 * The domain of _get_employees_from_attendees (:20-24): employees of the
 * allowed companies whose work contact is one of the attendee partners.
 * Returned in its flat AND form.
 */
export function getEmployeesFromAttendeesDomain(
  companyIds: readonly number[],
  partnerIds: readonly number[],
): DomainLeaf[] {
  return [
    ['company_id', 'in', [...companyIds]],
    ['work_contact_id', '!=', false],
    ['work_contact_id', 'in', [...partnerIds]],
  ];
}

export interface AttendeeEmployee {
  readonly id: number;
  readonly workContactId: number | null;
  readonly companyId: number | null;
}

/**
 * _get_employees_from_attendees (:19-25): the read_group rows as a map from
 * the attendee partner to its employee ids, in the input employee order.
 */
export function getEmployeesFromAttendees(
  attendeePartnerIds: readonly number[],
  companyIds: readonly number[],
  employees: readonly AttendeeEmployee[],
): Map<number, number[]> {
  const partnerIds = new Set(attendeePartnerIds);
  const companies = new Set(companyIds);
  const grouped = new Map<number, number[]>();
  for (const employee of employees) {
    if (employee.workContactId === null || !partnerIds.has(employee.workContactId)) continue;
    if (employee.companyId === null || !companies.has(employee.companyId)) continue;
    const ids = grouped.get(employee.workContactId);
    if (ids) {
      ids.push(employee.id);
    } else {
      grouped.set(employee.workContactId, [employee.id]);
    }
  }
  return grouped;
}

/** One version period with its working schedule (hr.version resource_calendar_id). */
export interface CalendarPeriod {
  readonly start: CalendarDate;
  readonly stop: CalendarDate;
  readonly calendarId: number | null;
  /** resource.calendar._is_flexible(): a flexible employee follows the company schedule. */
  readonly calendarFlexible: boolean;
}

export interface EmployeeSchedulePeriods {
  /** employee.resource_id.id. */
  readonly resourceId: number;
  /** _get_calendar_periods(start, stop) rows, date_from/date_to inclusive. */
  readonly periods: readonly CalendarPeriod[];
}

export interface ScheduleInput {
  /** _get_employees_from_attendees: partner id to employee ids. */
  readonly employeesByPartner: ReadonlyMap<number, readonly number[]>;
  /** env.company.resource_calendar_id. */
  readonly companyCalendarId: number | null;
  /** _get_calendar_periods: employee id to resource and version periods. */
  readonly calendarPeriodsByEmployee: ReadonlyMap<number, EmployeeSchedulePeriods>;
  /** employee._get_tz(start): the version timezone at the period start. */
  readonly employeeTimeZone: (employeeId: number, date: CalendarDate) => string;
  /** resource.resource.tz of each resource, as _get_resources_per_tz groups them. */
  readonly resourceTimeZone: (resourceId: number) => string;
  /** resource.calendar._work_intervals_batch(start, stop, resources_per_tz). */
  readonly getWorkIntervals: (
    calendarId: number | null,
    start: Date,
    stop: Date,
    resourcesPerTimeZone: ReadonlyMap<string, readonly number[]>,
  ) => ReadonlyMap<number | false, Intervals<Date, unknown>>;
  readonly startPeriod: Date;
  readonly stopPeriod: Date;
  /** _get_schedule merge argument; defaults to true. */
  readonly merge?: boolean;
}

function emptyIntervals(): Intervals<Date, unknown> {
  return new Intervals<Date, unknown>();
}

/**
 * _get_schedule (:27-93): per attendee partner, the union of their employees'
 * work intervals. Work intervals are intersected with each version period,
 * flexible calendars are treated as the company schedule, and the calendar
 * work intervals are merged (or kept per resource) according to `merge`.
 * Partner keys without an employee in a period are left out.
 */
export function getSchedule(input: ScheduleInput): Map<number, Intervals<Date, unknown>> {
  const schedules = new Map<number, Intervals<Date, unknown>>();
  if (input.employeesByPartner.size === 0) {
    return schedules;
  }
  const merge = input.merge ?? true;
  const attendeeEmployeeIds = new Set<number>();
  for (const employeeIds of input.employeesByPartner.values()) {
    for (const employeeId of employeeIds) attendeeEmployeeIds.add(employeeId);
  }

  // Order the employees' resources by the calendar involved in each period.
  const resourcesByCalendar = new Map<number | null, number[]>();
  for (const [employeeId, data] of input.calendarPeriodsByEmployee) {
    if (!attendeeEmployeeIds.has(employeeId)) continue;
    for (const period of data.periods) {
      const calendarId = period.calendarFlexible ? input.companyCalendarId : period.calendarId;
      const resources = resourcesByCalendar.get(calendarId);
      if (resources) {
        if (!resources.includes(data.resourceId)) resources.push(data.resourceId);
      } else {
        resourcesByCalendar.set(calendarId, [data.resourceId]);
      }
    }
  }

  // Compute all work intervals per calendar, once.
  const mergedByCalendar = new Map<number | null, Intervals<Date, unknown>>();
  const byResourceByCalendar = new Map<
    number | null,
    ReadonlyMap<number | false, Intervals<Date, unknown>>
  >();
  for (const [calendarId, resourceIds] of resourcesByCalendar) {
    const resourcesPerTimeZone = new Map<string, number[]>();
    for (const resourceId of resourceIds) {
      const timeZone = input.resourceTimeZone(resourceId);
      const resources = resourcesPerTimeZone.get(timeZone);
      if (resources) {
        resources.push(resourceId);
      } else {
        resourcesPerTimeZone.set(timeZone, [resourceId]);
      }
    }
    const workIntervals = new Map(
      input.getWorkIntervals(calendarId, input.startPeriod, input.stopPeriod, resourcesPerTimeZone),
    );
    workIntervals.delete(false);
    if (merge) {
      mergedByCalendar.set(calendarId, intersectAll(workIntervals.values()));
    } else {
      byResourceByCalendar.set(calendarId, workIntervals);
    }
  }

  // Compute each employee's schedule from their calendar periods.
  const scheduleByEmployee = new Map<number, Intervals<Date, unknown>>();
  for (const [employeeId, data] of input.calendarPeriodsByEmployee) {
    if (!attendeeEmployeeIds.has(employeeId)) continue;
    let employeeInterval = emptyIntervals();
    for (const period of data.periods) {
      const calendarId = period.calendarFlexible ? input.companyCalendarId : period.calendarId;
      const timeZone = input.employeeTimeZone(employeeId, period.start);
      const periodInterval = new Intervals<Date, unknown>([
        [
          combineWallDateAndTime(period.start, MIN_TIME, timeZone),
          combineWallDateAndTime(period.stop, MAX_TIME, timeZone),
          null,
        ],
      ]);
      const calendarInterval = merge
        ? (mergedByCalendar.get(calendarId) ?? emptyIntervals())
        : (byResourceByCalendar.get(calendarId)?.get(data.resourceId) ?? emptyIntervals());
      employeeInterval = employeeInterval.union(calendarInterval.intersection(periodInterval));
    }
    scheduleByEmployee.set(employeeId, employeeInterval);
  }

  // A partner's schedule is the union of their employees' schedules.
  for (const [partnerId, employeeIds] of input.employeesByPartner) {
    const employeesWithSchedule = employeeIds.filter(
      (employeeId) => (input.calendarPeriodsByEmployee.get(employeeId)?.periods.length ?? 0) > 0,
    );
    if (employeesWithSchedule.length === 0) {
      continue;
    }
    let partnerSchedule = emptyIntervals();
    for (const employeeId of employeesWithSchedule) {
      partnerSchedule = partnerSchedule.union(
        scheduleByEmployee.get(employeeId) ?? emptyIntervals(),
      );
    }
    schedules.set(partnerId, partnerSchedule);
  }
  return schedules;
}
