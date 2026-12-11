// The schedule data the rules compare worked time with, per employee.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:429-530
// (pinned 67611077d3ee):
//   _build_work_intervals_by_calendar :429-442
//   _get_work_intervals              :444-530
// The resource calendar ORM calls (_attendance_intervals_batch,
// _leave_intervals_batch) are replaced by interval providers; version
// periods and their calendar are caller data.

import { Intervals } from '@odoo/addon-resource';
import type { Interval } from '@odoo/addon-resource';

import { addDays, combineDayAndTime, floatToTime } from './datetime';
import type { EmployeeRef, TimeRule, WorkIntervalsByType } from './rule-types';

export interface VersionPeriod {
  readonly employeeId: number;
  /** The version period start date, inclusive. */
  readonly startDate: Date;
  /** The version period stop date, inclusive. */
  readonly stopDate: Date;
  readonly versionId: number;
  readonly resourceCalendarId: number | null;
  /** `employee.tz`, 'UTC' when unset: the employee's local wall time. */
  readonly tz: string;
  /** `version._is_fully_flexible()`. */
  readonly fullyFlexible: boolean;
}

/** The interval payload is not read, so providers return null payloads. */
export interface CalendarIntervals {
  readonly attendances: Intervals<Date, null>;
  readonly publicLeaves: Intervals<Date, null>;
}

/** `tz` is the employee timezone the intervals are expressed in. */
export type CalendarIntervalProvider = (
  calendarId: number | null,
  start: Date,
  end: Date,
  tz: string,
) => CalendarIntervals;

/** The resources of the batch grouped by timezone, as `resources_per_tz`. */
export type LeaveIntervalProvider = (
  calendarId: number,
  start: Date,
  end: Date,
  resourcesByTimeZone: ReadonlyMap<string, ReadonlySet<number>>,
) => ReadonlyMap<number, Intervals<Date, null>>;

export interface WorkIntervalsInput {
  readonly employees: readonly EmployeeRef[];
  readonly versionPeriodsByEmployee: ReadonlyMap<number, readonly VersionPeriod[]>;
  /** A reference calendar replacing the versions' calendars when set. */
  readonly scheduleCalendarId?: number | null;
  readonly getCalendarIntervals: CalendarIntervalProvider;
  readonly getLeaveIntervals: LeaveIntervalProvider;
}

function emptyIntervals(): Intervals<Date, null> {
  return new Intervals<Date, null>();
}

function asNullIntervals(intervals: Iterable<Interval<Date, unknown>>): Intervals<Date, null> {
  return new Intervals<Date, null>(
    [...intervals].map(([start, stop]) => [start, stop, null] as const),
  );
}

/**
 * _get_work_intervals (:444-530): per employee, the planned attendances, the
 * global leaves, the absence leaves and the fully flexible periods, all naive
 * local datetimes clipped to each version period.
 */
export function getWorkIntervals(input: WorkIntervalsInput): WorkIntervalsByType {
  const schedule = new Map<number, Intervals<Date, null>>();
  const leave = new Map<number, Intervals<Date, null>>();
  const publicLeave = new Map<number, Intervals<Date, null>>();
  const fullyFlexible = new Map<number, Intervals<Date, null>>();
  const scheduleCache = new Map<string, CalendarIntervals>();
  const leaveRequests = new Map<
    string,
    {
      calendarId: number;
      start: Date;
      end: Date;
      items: {
        employeeId: number;
        resourceId: number | null;
        tz: string;
        period: Intervals<Date, null>;
      }[];
    }
  >();

  for (const employee of input.employees) {
    const periods = input.versionPeriodsByEmployee.get(employee.id) ?? [];
    for (const versionPeriod of periods) {
      const periodStart = combineDayAndTime(versionPeriod.startDate, floatToTime(0));
      const periodEnd = combineDayAndTime(addDays(versionPeriod.stopDate, 1), floatToTime(0));
      const period = new Intervals<Date, null>([[periodStart, periodEnd, null]]);
      if (versionPeriod.fullyFlexible) {
        fullyFlexible.set(
          employee.id,
          (fullyFlexible.get(employee.id) ?? emptyIntervals()).union(period),
        );
        if (input.scheduleCalendarId == null) continue;
      }
      const scheduleCalendarId = input.scheduleCalendarId ?? versionPeriod.resourceCalendarId;
      const leaveCalendarId = versionPeriod.resourceCalendarId;
      const tz = versionPeriod.tz;
      const cacheKey = `${scheduleCalendarId ?? 'none'}|${tz}|${periodStart.getTime()}|${periodEnd.getTime()}`;
      let calendarIntervals = scheduleCache.get(cacheKey);
      if (!calendarIntervals) {
        calendarIntervals = input.getCalendarIntervals(
          scheduleCalendarId,
          periodStart,
          periodEnd,
          tz,
        );
        scheduleCache.set(cacheKey, calendarIntervals);
      }
      schedule.set(
        employee.id,
        (schedule.get(employee.id) ?? emptyIntervals()).union(
          asNullIntervals(calendarIntervals.attendances).intersection(period),
        ),
      );
      publicLeave.set(
        employee.id,
        (publicLeave.get(employee.id) ?? emptyIntervals()).union(
          asNullIntervals(calendarIntervals.publicLeaves).intersection(period),
        ),
      );
      if (leaveCalendarId != null) {
        const requestKey = `${leaveCalendarId}|${periodStart.getTime()}|${periodEnd.getTime()}`;
        const request = leaveRequests.get(requestKey);
        const item = {
          employeeId: employee.id,
          resourceId: employee.resourceId ?? null,
          tz,
          period,
        };
        if (request) request.items.push(item);
        else {
          leaveRequests.set(requestKey, {
            calendarId: leaveCalendarId,
            start: periodStart,
            end: periodEnd,
            items: [item],
          });
        }
      }
    }
  }

  for (const request of leaveRequests.values()) {
    const resourcesByTimeZone = new Map<string, Set<number>>();
    for (const item of request.items) {
      if (item.resourceId == null) continue;
      const resources = resourcesByTimeZone.get(item.tz) ?? new Set<number>();
      resources.add(item.resourceId);
      resourcesByTimeZone.set(item.tz, resources);
    }
    const leaveBatch = input.getLeaveIntervals(
      request.calendarId,
      request.start,
      request.end,
      resourcesByTimeZone,
    );
    for (const item of request.items) {
      if (item.resourceId == null) continue;
      const batch = leaveBatch.get(item.resourceId) ?? emptyIntervals();
      leave.set(
        item.employeeId,
        (leave.get(item.employeeId) ?? emptyIntervals()).union(
          asNullIntervals(batch).intersection(item.period),
        ),
      );
    }
  }

  return {
    schedule,
    leave,
    publicLeave,
    fullyFlexible,
  };
}

export interface BuildWorkIntervalsInput {
  readonly rules: readonly TimeRule[];
  readonly employees: readonly EmployeeRef[];
  readonly start: Date;
  readonly end: Date;
  readonly getScheduleCalendar: (rule: TimeRule) => number | null;
  readonly getWorkIntervals: (
    employees: readonly EmployeeRef[],
    start: Date,
    end: Date,
    scheduleCalendarId?: number | null,
  ) => WorkIntervalsByType;
}

/**
 * _build_work_intervals_by_calendar (:429-442): compute the work intervals
 * once per baseline calendar; key false is the employees' own schedules.
 */
export function buildWorkIntervalsByCalendar(
  input: BuildWorkIntervalsInput,
): Map<number | false, WorkIntervalsByType> {
  const byCalendar = new Map<number | false, WorkIntervalsByType>();
  if (input.rules.some((rule) => rule.calendarSource !== 'reference')) {
    byCalendar.set(false, input.getWorkIntervals(input.employees, input.start, input.end));
  }
  for (const rule of input.rules) {
    if (rule.calendarSource !== 'reference') continue;
    const calendarId = input.getScheduleCalendar(rule);
    const key = calendarId ?? false;
    if (byCalendar.has(key)) continue;
    byCalendar.set(
      key,
      input.getWorkIntervals(input.employees, input.start, input.end, calendarId),
    );
  }
  return byCalendar;
}
