// Public holiday days used by the French legal duration.
// Source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py
//   _get_durations, public holiday expansion :118-134
// The resource.calendar.leaves search is the caller's: rows are plain values.

import type { PublicHoliday } from '@odoo/addon-hr-holidays';
import { type CalendarDate, iterateCalendarDays } from '@odoo/addon-resource';

import { calendarDateAt } from './tz';

/** One global resource.calendar.leaves row with the timezone of its writer. */
export interface FrenchPublicHoliday extends PublicHoliday {
  /** `holiday.write_uid.tz`; null reads as UTC. */
  readonly writeUserTz: string | null;
}

/**
 * The calendar days covered by the public holidays of a company (:124-134):
 * holidays without a calendar or on the company calendar, in the company,
 * expanded from their UTC bounds in the writer's timezone. A holiday spanning
 * days adds every day, duplicates included in Odoo (a Set here).
 */
export function getPublicHolidayDays(
  holidays: readonly FrenchPublicHoliday[],
  companyId: bigint,
  companyCalendarId: bigint | null,
): ReadonlySet<CalendarDate> {
  const days = new Set<CalendarDate>();
  for (const holiday of holidays) {
    if (holiday.companyId !== companyId) continue;
    if (holiday.calendarId !== null && holiday.calendarId !== companyCalendarId) continue;
    const tz = holiday.writeUserTz ?? 'UTC';
    const start = calendarDateAt(holiday.dateFrom, tz);
    const end = calendarDateAt(holiday.dateTo, tz);
    for (const day of iterateCalendarDays(start, end)) days.add(day);
  }
  return days;
}
