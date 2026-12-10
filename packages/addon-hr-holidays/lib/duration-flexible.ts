// Pure port of the flexible-schedule branch of hr.leave._get_durations.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _get_durations, flexible branch :1071-1096

import { type CalendarDate, iterateCalendarDays } from '@odoo/addon-resource';

import { filteredPublicHolidays, subtractPublicHolidays } from './duration-shared';
import type { Duration, LeaveDurationInput } from './duration-types';
import { calendarDateAt } from './tz';

/** A flexible request: the branch dereferences the request dates. */
export type FlexibleDurationInput = LeaveDurationInput & {
  readonly dateFrom: Date;
  readonly dateTo: Date;
  readonly requestDateFrom: CalendarDate;
  readonly requestDateTo: CalendarDate;
};

/**
 * `_get_durations` for a fully flexible schedule, or a flexible one on a
 * single day (:1071-1096): the real length of the request minus the public
 * holidays, and the request days that are not public holidays.
 */
export function flexibleDuration(input: FlexibleDurationInput): Duration {
  const filtered = input.includePublicHolidaysInDuration ? [] : filteredPublicHolidays(input);
  const hours = subtractPublicHolidays(input.dateFrom, input.dateTo, filtered);
  if (input.requestUnit === 'hour') {
    return { days: hours / 24, hours };
  }
  const offDates = new Set(iterateCalendarDays(input.requestDateFrom, input.requestDateTo));
  for (const holiday of filtered) {
    for (const day of iterateCalendarDays(
      calendarDateAt(holiday.dateFrom, input.employeeTz),
      calendarDateAt(holiday.dateTo, input.employeeTz),
    )) {
      offDates.delete(day);
    }
  }
  let days = offDates.size;
  if (input.requestUnit === 'half_day') {
    // A half-day bound is only off half a day, unless it is a public holiday.
    if (input.requestDateFromPeriod === 'pm' && offDates.has(input.requestDateFrom)) {
      days -= 0.5;
    }
    if (input.requestDateToPeriod === 'am' && offDates.has(input.requestDateTo)) {
      days -= 0.5;
    }
  }
  return { days: Math.max(0, days), hours };
}
