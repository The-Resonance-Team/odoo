// Pure day counting of the Indian sandwich rule.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py
//   _l10n_in_is_working              :79-80
//   _l10n_in_count_adjacent_non_working :82-93
//   _l10n_in_count_days_by_sandwich_policy :180-200
// (pinned 67611077d3ee).

import { addCalendarDays, compareCalendarDates, iterateCalendarDays } from '@odoo/addon-resource';

import type { CalendarDate, SandwichCalendar, SandwichLeave } from './types';
import { sandwichPolicy } from './work-entry-type';

/**
 * `_l10n_in_is_working` (hr_leave.py:79-80): a day is working when it is not a
 * company public holiday and the calendar has a work attendance for it.
 */
export function isWorkingDay(
  onDate: CalendarDate,
  publicHolidayDates: ReadonlySet<CalendarDate>,
  calendar: SandwichCalendar,
): boolean {
  return !publicHolidayDates.has(onDate) && calendar.worksOnDate(onDate);
}

export interface AdjacentNonWorkingOptions {
  readonly reverse?: boolean;
  readonly includeStart?: boolean;
}

/**
 * `_l10n_in_count_adjacent_non_working` (hr_leave.py:82-93): walks from
 * `startDate` (or the day after, depending on `includeStart`) in the chosen
 * direction until a working day, at most 30 days, then counts the walked days
 * under the leave's sandwich policy. The walk stops before the working day, so
 * a range ending on a non-working day is counted whole.
 */
export function countAdjacentNonWorking(
  leave: SandwichLeave,
  startDate: CalendarDate,
  publicHolidayDates: ReadonlySet<CalendarDate>,
  options: AdjacentNonWorkingOptions = {},
): number {
  const step = options.reverse ? -1 : 1;
  const firstDay = options.includeStart ? startDate : addCalendarDays(startDate, step);
  let current = firstDay;
  for (let index = 0; index < 30; index += 1) {
    if (isWorkingDay(current, publicHolidayDates, leave.calendar)) {
      break;
    }
    current = addCalendarDays(current, step);
  }
  if (current === firstDay) {
    return 0;
  }
  const end = addCalendarDays(current, -step);
  const dateFrom = compareCalendarDates(firstDay, end) <= 0 ? firstDay : end;
  const dateTo = compareCalendarDates(firstDay, end) <= 0 ? end : firstDay;
  return countDaysBySandwichPolicy(leave, dateFrom, dateTo, publicHolidayDates);
}

/**
 * `_l10n_in_count_days_by_sandwich_policy` (hr_leave.py:180-200): every day of
 * the range counts under the 'full' policy; working days always count; under
 * 'weekend' the weekend days also count, under 'public_holiday' the company
 * holidays also count.
 */
export function countDaysBySandwichPolicy(
  leave: SandwichLeave,
  dateFrom: CalendarDate,
  dateTo: CalendarDate,
  publicHolidayDates: ReadonlySet<CalendarDate>,
): number {
  const policy = sandwichPolicy(leave.sandwichPolicy);
  let totalLeaves = 0;
  for (const currentDate of iterateCalendarDays(dateFrom, dateTo)) {
    const isWeekend = !leave.calendar.worksOnDate(currentDate);
    const isPublicHoliday = publicHolidayDates.has(currentDate);
    if (
      policy === 'full' ||
      (!isWeekend && !isPublicHoliday) ||
      (policy === 'weekend' && isWeekend) ||
      (policy === 'public_holiday' && isPublicHoliday)
    ) {
      totalLeaves += 1;
    }
  }
  return totalLeaves;
}
