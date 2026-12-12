// Pure port of the calendar.event weekday occurrence.
// Source: odoo-old/addons/calendar/models/calendar_event.py (pinned
// 67611077d3ee)
//   get_weekday_occurence :80-93

import type { CalendarDate } from '@odoo/addon-mail';

/**
 * `get_weekday_occurence` (calendar_event.py:80-93): the 1-based occurrence
 * of the day's weekday in its month; a fourth or fifth occurrence means the
 * last one (-1). The port keeps Odoo's spelling in the docstring only.
 */
export function getWeekdayOccurrence(date: CalendarDate): number {
  const day = Number(date.slice(8, 10));
  const occurrenceInMonth = Math.ceil(day / 7);
  if (occurrenceInMonth === 4 || occurrenceInMonth === 5) {
    return -1;
  }
  return occurrenceInMonth;
}
