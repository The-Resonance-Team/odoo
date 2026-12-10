// Helpers shared by the hr.leave duration branches.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _subtract_public_holidays :2111-2124
//   _plans_hours_on_the_clock  :1292-1306
// and the per-day bookkeeping of _get_durations (:903-1131).

import { type CalendarDate, Intervals, iterateCalendarDays } from '@odoo/addon-resource';

import type { LeaveDurationInput, PublicHoliday } from './duration-types';
import { floatIsZero } from './float-utils';
import { calendarDateAt } from './tz';

/** Hours covered by a set of intervals: Odoo's `sum_intervals`. */
function intervalHours(intervals: Intervals<Date, null>): number {
  let total = 0;
  for (const [start, stop] of intervals) {
    total += (stop.getTime() - start.getTime()) / 3_600_000;
  }
  return total;
}

/**
 * `_subtract_public_holidays` (hr_leave.py:2111-2124): the clock hours of the
 * request minus the given public holidays.
 */
export function subtractPublicHolidays(
  dateFrom: Date,
  dateTo: Date,
  publicHolidays: readonly PublicHoliday[],
): number {
  const leaveIntervals = new Intervals<Date, null>([[dateFrom, dateTo, null]]);
  if (publicHolidays.length === 0) {
    return intervalHours(leaveIntervals);
  }
  const holidayIntervals = new Intervals<Date, null>(
    publicHolidays.map((holiday) => [holiday.dateFrom, holiday.dateTo, null] as const),
  );
  return intervalHours(leaveIntervals.difference(holidayIntervals));
}

/**
 * The public holidays of the request: the ones of its calendar or without a
 * calendar, in its company (`filtered(lambda h: (h.calendar_id == calendar or
 * not h.calendar_id) and h.company_id == leave.company_id)`, :1009-1012).
 */
export function filteredPublicHolidays(leave: LeaveDurationInput): readonly PublicHoliday[] {
  return leave.publicHolidays.filter(
    (holiday) =>
      (holiday.calendarId === null || holiday.calendarId === leave.calendarId) &&
      holiday.companyId === leave.companyId,
  );
}

/** The calendar days covered by public holidays, read in `employeeTz`. */
export function publicHolidayDates(
  publicHolidays: readonly PublicHoliday[],
  employeeTz: string,
): ReadonlySet<CalendarDate> {
  const days = new Set<CalendarDate>();
  for (const holiday of publicHolidays) {
    const start = calendarDateAt(holiday.dateFrom, employeeTz);
    const end = calendarDateAt(holiday.dateTo, employeeTz);
    for (const day of iterateCalendarDays(start, end)) {
      days.add(day);
    }
  }
  return days;
}

/** `ceil((date_to - date_from).total_seconds()) / 3600`, clock hours. */
export function clockHours(dateFrom: Date, dateTo: Date): number {
  return Math.ceil((dateTo.getTime() - dateFrom.getTime()) / 1000) / 3600;
}

/**
 * `_plans_hours_on_the_clock` (hr_leave.py:1292-1306): the hours are clock
 * time for working time types requested in hours on a single day or over a
 * period without working time.
 */
export function plansHoursOnTheClock(leave: LeaveDurationInput, workedHours: number): boolean {
  return (
    leave.countAs !== 'absence' &&
    leave.requestUnit === 'hour' &&
    ((leave.requestDateFrom !== null && leave.requestDateFrom === leave.requestDateTo) ||
      floatIsZero(workedHours, 2))
  );
}
