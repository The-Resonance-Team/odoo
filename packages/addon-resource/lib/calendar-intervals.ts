// Pure ports of the resource.calendar interval methods.
// Source: odoo-old/addons/resource/models/resource_calendar.py
//   _get_attendance_intervals_days_data :727-777
//   _get_reference_hours_per_day        :779-789
//   _get_closest_work_time             :791-835
//   _get_unusual_days                  :837-873
// The interval builders (_attendance_intervals_batch, _leave_intervals_batch,
// _work_intervals_batch) are not ported: the caller supplies the intervals in
// the resource timezone, and the timezone conversion itself is out of scope.

import type { Attendance } from './attendance';
import { filterAttendancesByDate } from './attendance';
import type { CalendarDate } from './calendar-date';
import { addCalendarDays, iterateCalendarDays, utcDayOf, utcStartOfDay } from './calendar-date';
import type { Interval } from './intervals';

/** Odoo's float_round HALF-UP on the 0.001 precision of a non-negative day count. */
function roundDays(value: number): number {
  if (value === 0) return 0;
  const normalized = value * 1000;
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 50);
  return Math.round(normalized + Math.sign(normalized) * epsilon) / 1000;
}

export interface DaysData {
  readonly days: number;
  readonly hours: number;
}

export interface DaysDataOptions {
  /** resource.calendar.hours_per_day. */
  readonly hoursPerDay: number;
  /** attendance_ids filtered to duration-based lines. */
  readonly durationBasedAttendances?: readonly Attendance[];
  /** The _get_reference_hours_per_day override (hr_work_entry); defaults to hoursPerDay. */
  readonly referenceHoursPerDay?: (day: CalendarDate) => number;
  /**
   * Whether a calendar is set (Odoo's `self`). Without one Odoo reads
   * hours_per_day from an empty recordset (0), so any day with hours counts
   * as a full day. Defaults to true.
   */
  readonly hasCalendar?: boolean;
  /** Calendar day of an instant in the intervals' timezone; defaults to the UTC day. */
  readonly dayOf?: (instant: Date) => CalendarDate;
  /** First instant of a calendar day; defaults to 00:00 UTC. */
  readonly startOfDay?: (day: CalendarDate) => Date;
}

/**
 * _get_attendance_intervals_days_data (resource_calendar.py:727-777): the
 * duration of the intervals as days and hours. Intervals are split per day;
 * a day with duration-based attendances counts proportionally to their total
 * hours, any other day counts 0.5 when it has at most 3/4 of the day's
 * reference hours and 1 above. Days are rounded to 0.001, hours are not.
 */
export function getAttendanceIntervalsDaysData(
  attendanceIntervals: Iterable<Interval<Date, unknown>>,
  options: DaysDataOptions,
): DaysData {
  const dayOf = options.dayOf ?? utcDayOf;
  const startOfDay = options.startOfDay ?? utcStartOfDay;
  const dayHours = new Map<CalendarDate, number>();
  for (const [start, stop] of attendanceIntervals) {
    let cursor = start;
    while (cursor < stop) {
      const day = dayOf(cursor);
      const nextDayStart = startOfDay(addCalendarDays(day, 1));
      const dayEnd = stop < nextDayStart ? stop : nextDayStart;
      dayHours.set(
        day,
        (dayHours.get(day) ?? 0) + (dayEnd.getTime() - cursor.getTime()) / 3_600_000,
      );
      cursor = dayEnd;
    }
  }

  const durationBasedAttendances = options.durationBasedAttendances ?? [];
  const hasCalendar = options.hasCalendar ?? true;
  let days = 0;
  for (const [day, hours] of dayHours) {
    const attendances = filterAttendancesByDate(durationBasedAttendances, day);
    if (attendances.length > 0) {
      const dayDuration = attendances.reduce(
        (total, attendance) => total + (attendance.durationHours ?? 0),
        0,
      );
      days += dayDuration ? hours / dayDuration : 0;
    } else {
      const referenceHours = hasCalendar
        ? (options.referenceHoursPerDay?.(day) ?? options.hoursPerDay)
        : 0;
      days += hours <= (referenceHours * 3) / 4 ? 0.5 : 1;
    }
  }
  let hours = 0;
  for (const value of dayHours.values()) hours += value;
  return { days: roundDays(days), hours };
}

/**
 * _get_reference_hours_per_day (resource_calendar.py:779-789): the hours a day
 * is theoretically made of. The base implementation is the calendar's average
 * hours_per_day; `day` exists for overrides (hr_work_entry adds attendances
 * counted as absence).
 */
export function getReferenceHoursPerDay(hoursPerDay: number, _day?: CalendarDate): number {
  return hoursPerDay;
}

export interface ClosestWorkTimeInput {
  readonly dt: Date;
  /** Work intervals of one resource, in its timezone, leaves already deducted. */
  readonly workIntervals: Iterable<Interval<Date, unknown>>;
  /** Look for the closest interval end instead of the closest start. */
  readonly matchEnd?: boolean;
  /**
   * Bounds to search in. Odoo defaults to the resource's day of `dt`; without
   * a timezone the port defaults to the UTC day.
   */
  readonly searchRange?: readonly [Date, Date];
}

/**
 * _get_closest_work_time (resource_calendar.py:791-835): the work interval
 * boundary (start, or end with matchEnd) closest to dt, or null when dt is
 * outside the search range or no work interval intersects it.
 */
export function getClosestWorkTime(input: ClosestWorkTimeInput): Date | null {
  const { dt, workIntervals, matchEnd = false, searchRange } = input;
  const day = utcDayOf(dt);
  const rangeStart = searchRange ? searchRange[0] : utcStartOfDay(day);
  const rangeEnd = searchRange ? searchRange[1] : utcStartOfDay(addCalendarDays(day, 1));
  if (dt < rangeStart || dt > rangeEnd) return null;
  const boundary = ([start, stop]: Interval<Date, unknown>): Date => (matchEnd ? stop : start);
  const sorted = [...workIntervals].sort(
    (left, right) =>
      Math.abs(boundary(left).getTime() - dt.getTime()) -
      Math.abs(boundary(right).getTime() - dt.getTime()),
  );
  return sorted.length > 0 ? boundary(sorted[0]) : null;
}

export interface UnusualDaysInput {
  readonly start: Date;
  readonly end: Date;
  /** Calendar-level work intervals, leaves already deducted (normal mode). */
  readonly workIntervals?: Iterable<Interval<Date, unknown>>;
  /**
   * Flexible resource mode: the resource's leave intervals. A day with a
   * leave is unusual, unlike normal mode where a day without work is.
   */
  readonly flexibleLeaveIntervals?: Iterable<Interval<Date, unknown>>;
  /** Calendar day of an instant; defaults to the UTC day. */
  readonly dayOf?: (instant: Date) => CalendarDate;
}

/**
 * _get_unusual_days (resource_calendar.py:837-873): for each day of
 * [start, end], whether it is unusual. Normally a day without work is
 * unusual; for a flexible resource only a day covered by a leave is. The
 * leave domain (absence only, company) and the interval builders are the
 * caller's.
 */
export function getUnusualDays(input: UnusualDaysInput): Record<CalendarDate, boolean> {
  const dayOf = input.dayOf ?? utcDayOf;
  const days = iterateCalendarDays(dayOf(input.start), dayOf(input.end));
  const result: Record<CalendarDate, boolean> = {};
  if (input.flexibleLeaveIntervals) {
    const leaveDays = new Set<CalendarDate>();
    for (const [start, stop] of input.flexibleLeaveIntervals) {
      for (let day = dayOf(start); day <= dayOf(stop); day = addCalendarDays(day, 1)) {
        leaveDays.add(day);
      }
    }
    for (const day of days) result[day] = leaveDays.has(day);
    return result;
  }
  const works = new Set<CalendarDate>();
  for (const [start] of input.workIntervals ?? []) works.add(dayOf(start));
  for (const day of days) result[day] = !works.has(day);
  return result;
}
