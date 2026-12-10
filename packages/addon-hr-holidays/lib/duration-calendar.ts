// Pure port of the calendar-days branch of hr.leave._get_durations.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _get_durations, `elif leave.work_entry_type_id.count_days_as == 'calendar'` :997-1068

import { type CalendarDate, calendarDaysBetween, iterateCalendarDays } from '@odoo/addon-resource';

import {
  filteredPublicHolidays,
  publicHolidayDates,
  subtractPublicHolidays,
} from './duration-shared';
import type { Duration, LeaveDurationInput } from './duration-types';

/** A calendar-days request: the branch dereferences the request dates. */
export type CalendarDaysInput = LeaveDurationInput & {
  readonly dateFrom: Date;
  readonly dateTo: Date;
  readonly requestDateFrom: CalendarDate;
  readonly requestDateTo: CalendarDate;
};

/**
 * `_get_durations` for `count_days_as == 'calendar'` (:997-1068): every day of
 * the request counts, public holidays only when the type excludes them, and
 * a partial-day request adds the schedule-less days around the worked ones.
 */
export function calendarDaysDuration(input: CalendarDaysInput): Duration {
  const startDate = input.requestDateFrom;
  const endDate = input.requestDateTo;
  const [dayStart, dayEnd] = input.dayHours;
  if (input.requestUnit === 'day') {
    const days = input.includePublicHolidaysInDuration
      ? calendarDaysBetween(startDate, endDate) + 1
      : Math.ceil(
          subtractPublicHolidays(input.dateFrom, input.dateTo, filteredPublicHolidays(input)) / 24,
        );
    return { days, hours: days * (dayEnd - dayStart) };
  }

  // Partial day leave: start from the worked days, then add the days the
  // schedule does not cover (weekends and public holidays).
  let hours = input.workDaysData.hours;
  let days = input.workDaysData.days;
  if (!input.calendarIsFlexible) {
    const workingDates = new Set(input.workTimePerDay.map(([day]) => day));
    const totalDates = [...iterateCalendarDays(startDate, endDate)];
    const holidayDates = publicHolidayDates(
      input.publicHolidays.filter((holiday) => holiday.companyId === input.companyId),
      input.employeeTz,
    );
    const uncovered = new Set(
      totalDates.filter((day) => !workingDates.has(day) && !holidayDates.has(day)),
    );
    if (uncovered.size > 0) {
      if (startDate === endDate) {
        // Count only the hours within the calendar working range.
        const dayHours =
          Math.min(dayEnd, input.requestHourTo) - Math.max(dayStart, input.requestHourFrom);
        hours += Math.max(0, dayHours);
        days += dayHours / input.calendarHoursPerDay;
        uncovered.delete(startDate);
      } else {
        if (uncovered.has(startDate)) {
          days += input.requestDateFromPeriod === 'pm' ? 0.5 : 1;
          hours += Math.max(0, dayEnd - Math.max(dayStart, input.requestHourFrom));
          uncovered.delete(startDate);
        }
        if (uncovered.has(endDate)) {
          days += input.requestDateToPeriod === 'pm' ? 1 : 0.5;
          hours += Math.max(0, Math.min(dayEnd, input.requestHourTo) - dayStart);
          uncovered.delete(endDate);
        }
      }
      days += uncovered.size;
      hours += uncovered.size * input.calendarHoursPerDay;
    }
  }
  return { days, hours };
}
