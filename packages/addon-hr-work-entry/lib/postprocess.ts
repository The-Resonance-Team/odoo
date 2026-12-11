// Pure merge and postprocess helpers of the hr.work.entry version generation.
// Source: odoo-old/addons/hr_work_entry/models/hr_version.py:652-680,
// :682-700 and :702-758 (pinned 67611077d3ee). The postprocess loop itself
// (_generate_work_entries_postprocess :761) is out of this slice.

import type { Attendance, CalendarDate, DaysData, Interval } from '@odoo/addon-resource';
import { getAttendanceIntervalsDaysData, Intervals } from '@odoo/addon-resource';
import type { WorkEntryType, WorkEntryVal } from './types';
import { calendarDateAt, localStartOfDay } from './local-datetime';

/**
 * _enrich_work_entry_val (:652-661): hook called on each value once date and
 * duration are set, before merging. Extensions modify the value in place
 * (hr_payroll sets trimmed_duration); the base implementation is a no-op.
 */
export function enrichWorkEntryVal(
  val: WorkEntryVal,
  hook?: (val: WorkEntryVal) => void,
): WorkEntryVal {
  hook?.(val);
  return val;
}

/**
 * _get_work_entry_merge_key (:663-680): the identity of the values to merge,
 * (date, work_entry_type_id, employee_id, version_id, company_id). Odoo's
 * tuple key becomes a '|'-joined string so it can key a JS Map; the components
 * are ids and an ISO day, which cannot contain the separator.
 */
export function getWorkEntryMergeKey(vals: WorkEntryVal): string {
  if (vals.date === undefined) throw new Error("Missing 'date' on work entry value");
  if (vals.employeeId === undefined) throw new Error("Missing 'employee_id' on work entry value");
  if (vals.versionId === undefined) throw new Error("Missing 'version_id' on work entry value");
  return [
    vals.date,
    vals.workEntryTypeId ?? '',
    vals.employeeId,
    vals.versionId,
    vals.companyId ?? '',
  ].join('|');
}

/**
 * _generate_work_entries_postprocess_adapt_to_calendar (:682-700): whether the
 * duration is computed from the working schedule. True for absence types by
 * default; hr_holidays and hr_holidays attendance override it through hooks.
 * A value without a work entry type returns false.
 */
export function generateWorkEntriesPostprocessAdaptToCalendar(
  vals: WorkEntryVal,
  workEntryTypeOf: (id: bigint) => WorkEntryType | undefined,
): boolean {
  if (vals.workEntryTypeId == null) return false;
  return workEntryTypeOf(vals.workEntryTypeId)?.countAs === 'absence';
}

/** A resource.calendar as _get_work_days_data_by_period reads it. */
export interface WorkDaysCalendar {
  readonly id: bigint | null;
  readonly hoursPerDay: number;
  readonly durationBasedAttendances?: readonly Attendance[];
  readonly hasCalendar?: boolean;
  /** The _get_reference_hours_per_day override; the base uses hoursPerDay. */
  readonly referenceHoursPerDay?: (day: CalendarDate) => number;
}

/** An hr.employee as _get_work_days_data_by_period reads it. */
export interface WorkDaysEmployee {
  readonly id: bigint;
  readonly resourceId: bigint | null;
  /** `resource.resource.tz` (grouped by `_get_resources_per_tz`), not hr.employee.tz. */
  readonly resourceTz: string | null;
  /** resource_calendar_id plus every version calendar (archived versions too). */
  readonly calendarIds: readonly (bigint | null)[];
}

/** One postprocess period and the employees whose value falls in it. */
export interface WorkDaysPeriod {
  readonly start: Date;
  readonly stop: Date;
  readonly employees: readonly WorkDaysEmployee[];
}

export interface WorkDaysDataByPeriodInput {
  readonly calendar: WorkDaysCalendar | null;
  readonly periods: readonly WorkDaysPeriod[];
  readonly isFlexible: (calendarId: bigint | null) => boolean;
  /** The calendar's own attendance intervals in a timezone (out-of-scope builder). */
  readonly attendanceIntervals: (
    calendarId: bigint,
    start: Date,
    stop: Date,
    tz: string,
  ) => Iterable<Interval<Date, unknown>>;
  /** The employees work days data of one period (_get_work_days_data_batch). */
  readonly workDaysDataBatch: (
    period: WorkDaysPeriod,
    calendarId: bigint | null,
  ) => ReadonlyMap<bigint, DaysData>;
}

/** {period: {employee_id: {'days', 'hours'}}}, periods keyed by periodKey. */
export type WorkDaysDataByPeriod = ReadonlyMap<string, ReadonlyMap<bigint, DaysData>>;

/** The map key of a period: its start and stop instants. */
export function periodKey(period: { readonly start: Date; readonly stop: Date }): string {
  return `${period.start.getTime()}|${period.stop.getTime()}`;
}

/** bisect.bisect_right on sorted date bounds. */
function bisectRight(bounds: readonly Date[], value: Date): number {
  let low = 0;
  let high = bounds.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (value.getTime() < bounds[middle].getTime()) high = middle;
    else low = middle + 1;
  }
  return low;
}

/**
 * _get_work_days_data_by_period (:702-758): the planned time of employees on
 * several periods. The attendance intervals are computed once for all periods
 * and clipped to each of them, but only when that is valid: one period, no
 * calendar, or any employee calendar flexible (then the intervals depend on
 * the period and each period is computed on its own).
 */
export function getWorkDaysDataByPeriod(input: WorkDaysDataByPeriodInput): WorkDaysDataByPeriod {
  const { calendar, periods } = input;
  const calendars = new Set<bigint | null>();
  if (calendar) calendars.add(calendar.id);
  for (const period of periods) {
    for (const employee of period.employees) {
      for (const calendarId of employee.calendarIds) calendars.add(calendarId);
    }
  }
  const anyFlexible = [...calendars].some((calendarId) => input.isFlexible(calendarId));
  const result = new Map<string, Map<bigint, DaysData>>();
  if (periods.length === 1 || !calendar || anyFlexible) {
    for (const period of periods) {
      result.set(periodKey(period), new Map(input.workDaysDataBatch(period, calendar?.id ?? null)));
    }
    return result;
  }

  const start = new Date(Math.min(...periods.map((period) => period.start.getTime())));
  const stop = new Date(Math.max(...periods.map((period) => period.stop.getTime())));
  const employeesByTz = new Map<string, WorkDaysEmployee[]>();
  for (const period of periods) {
    for (const employee of period.employees) {
      const tz = employee.resourceTz ?? 'UTC';
      const employees = employeesByTz.get(tz) ?? [];
      employees.push(employee);
      employeesByTz.set(tz, employees);
    }
  }
  for (const [tz, tzEmployees] of employeesByTz) {
    const intervals = [...input.attendanceIntervals(calendar.id as bigint, start, stop, tz)];
    const intervalStops = intervals.map((interval) => interval[1]);
    const tzEmployeeIds = new Set(tzEmployees.map((employee) => employee.id));
    for (const period of periods) {
      const periodEmployees = period.employees.filter((employee) => tzEmployeeIds.has(employee.id));
      if (periodEmployees.length === 0) continue;
      // localized() is the identity for the UTC-naive Dates of the port, and
      // astimezone(tz) keeps the instant.
      const periodStart = period.start;
      const periodStop = period.stop;
      const periodIntervals: Interval<Date, unknown>[] = [];
      let index = bisectRight(intervalStops, periodStart);
      while (index < intervals.length && intervals[index][0].getTime() < periodStop.getTime()) {
        const [intervalStart, intervalStop, records] = intervals[index];
        periodIntervals.push([
          new Date(Math.max(periodStart.getTime(), intervalStart.getTime())),
          new Date(Math.min(periodStop.getTime(), intervalStop.getTime())),
          records,
        ]);
        index += 1;
      }
      const data = getAttendanceIntervalsDaysData(
        new Intervals(periodIntervals, { keepDistinct: true }),
        {
          hoursPerDay: calendar.hoursPerDay,
          durationBasedAttendances: calendar.durationBasedAttendances,
          hasCalendar: calendar.hasCalendar ?? true,
          referenceHoursPerDay: calendar.referenceHoursPerDay,
          dayOf: (instant) => calendarDateAt(instant, tz),
          startOfDay: (day) => localStartOfDay(day, tz),
        },
      );
      const periodResult = result.get(periodKey(period)) ?? new Map<bigint, DaysData>();
      for (const employee of periodEmployees) periodResult.set(employee.id, data);
      result.set(periodKey(period), periodResult);
    }
  }
  return result;
}
