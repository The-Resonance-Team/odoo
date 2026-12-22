// Company public holidays expanded to the local days they cover.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py:160-176
//   _l10n_in_prepare_sandwich_context (the resource.calendar.leaves part)
// and :129-130 _to_local_date (pinned 67611077d3ee).

import { iterateCalendarDays } from '@odoo/addon-resource';

import { localDateAt } from './local-date';
import type { CalendarDate, PublicHolidayRecord, SandwichLeave } from './types';

export interface PublicHolidayDatesInput {
  /** The `resource.calendar.leaves` rows with `resource_id = False`. */
  readonly publicHolidays: readonly PublicHolidayRecord[];
  /** `res.company.tz` per company id. */
  readonly companyTimezones?: ReadonlyMap<bigint, string | null>;
  /** `env.context['tz']`. */
  readonly contextTz?: string | null;
  /** `env.user.tz`. */
  readonly userTz?: string | null;
}

/**
 * `_l10n_in_prepare_sandwich_context`'s public holiday map (hr_leave.py:160-176):
 * each holiday's UTC bounds are read as local days in the company timezone
 * (`company.tz or context tz or user tz or UTC`) and every covered day maps to
 * the holiday. A company with holidays always has an entry, possibly empty.
 */
export function groupPublicHolidayDatesByCompany(
  input: PublicHolidayDatesInput,
): ReadonlyMap<bigint, ReadonlyMap<CalendarDate, PublicHolidayRecord>> {
  const byCompany = new Map<bigint, Map<CalendarDate, PublicHolidayRecord>>();
  for (const holiday of input.publicHolidays) {
    const timeZone =
      input.companyTimezones?.get(holiday.companyId) || input.contextTz || input.userTz || 'UTC';
    let companyDates = byCompany.get(holiday.companyId);
    if (!companyDates) {
      companyDates = new Map();
      byCompany.set(holiday.companyId, companyDates);
    }
    const localStart = localDateAt(holiday.dateFrom, timeZone);
    const localEnd = localDateAt(holiday.dateTo, timeZone);
    for (const day of iterateCalendarDays(localStart, localEnd)) {
      companyDates.set(day, holiday);
    }
  }
  return byCompany;
}

/**
 * `_l10n_in_get_public_holiday_dates` (hr_leave.py:273-275): the company's
 * public holiday days, or none when the leave type counts public holidays in
 * its duration.
 */
export function getPublicHolidayDates(
  leave: Pick<SandwichLeave, 'companyId' | 'includePublicHolidaysInDuration'>,
  publicHolidaysDatesByCompany: ReadonlyMap<bigint, ReadonlyMap<CalendarDate, PublicHolidayRecord>>,
): ReadonlySet<CalendarDate> {
  if (leave.includePublicHolidaysInDuration) {
    return new Set();
  }
  const companyDates =
    leave.companyId === null ? undefined : publicHolidaysDatesByCompany.get(leave.companyId);
  return new Set(companyDates ? companyDates.keys() : []);
}
