// Pure ports of the optional holiday model and its employee calendar data.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/l10n_in_hr_leave_optional_holiday.py
//   default_get              :14-17
//   _compute_display_name    :24-30
// and odoo-old/addons/l10n_in_hr_holidays/models/hr_employee.py
//   get_special_days_data    :10-12
//   _get_optional_holidays_data :14-31
// (pinned 67611077d3ee).

import { compareCalendarDates } from '@odoo/addon-resource';

import type { CalendarDate } from './types';

/** One `l10n.in.hr.leave.optional.holiday` row. */
export interface OptionalHoliday {
  readonly id: bigint;
  readonly name: string;
  readonly date: CalendarDate | null;
  readonly companyId: bigint | null;
}

/**
 * `default_get` (l10n_in_hr_leave_optional_holiday.py:14-17): using the model
 * requires an Indian company. Returns Odoo's user-error message, or null when
 * the company country is India.
 */
export function checkOptionalHolidayCompany(countryCode: string | null): string | null {
  if (countryCode !== 'IN') {
    return 'You must be logged in an Indian company to use this feature';
  }
  return null;
}

/**
 * `_compute_display_name` (l10n_in_hr_leave_optional_holiday.py:24-30): the name,
 * followed by the ISO date in parentheses when it has one.
 */
export function optionalHolidayDisplayName(holiday: OptionalHoliday): string {
  return holiday.date ? `${holiday.name} (${holiday.date})` : holiday.name;
}

export interface OptionalHolidayRangeInput {
  readonly dateStart: CalendarDate;
  readonly dateEnd: CalendarDate;
  /** `env.companies.ids`. */
  readonly companyIds: readonly bigint[];
}

/**
 * The search of `_get_optional_holidays_data` (hr_employee.py:16-20):
 * `date <= dateEnd`, `date >= dateStart` and `company_id in companyIds`. The
 * model's `_order` is 'date desc' (l10n_in_hr_leave_optional_holiday.py:9), so
 * the rows come back newest first; equal dates keep their input order.
 */
export function filterOptionalHolidaysInRange(
  holidays: readonly OptionalHoliday[],
  input: OptionalHolidayRangeInput,
): readonly OptionalHoliday[] {
  const companyIds = new Set(input.companyIds);
  const dated = holidays.filter(
    (holiday): holiday is OptionalHoliday & { date: CalendarDate; companyId: bigint } =>
      holiday.date !== null &&
      holiday.companyId !== null &&
      companyIds.has(holiday.companyId) &&
      compareCalendarDates(holiday.date, input.dateEnd) <= 0 &&
      compareCalendarDates(holiday.date, input.dateStart) >= 0,
  );
  return [...dated].sort((left, right) => compareCalendarDates(right.date, left.date));
}

/** A calendar-view event of `_get_optional_holidays_data` (hr_employee.py:20-30). */
export interface OptionalHolidayEvent {
  readonly id: bigint;
  readonly title: string;
  readonly isAllDay: true;
  readonly start: CalendarDate;
  readonly startType: 'date';
  readonly end: CalendarDate;
  readonly endType: 'date';
}

/**
 * `_get_optional_holidays_data` mapping (hr_employee.py:20-30): each holiday as
 * an all-day calendar event with the negated id, its name and ISO start/end.
 * A holiday without a date is skipped where Odoo would raise.
 */
export function buildOptionalHolidayEvents(
  holidays: readonly OptionalHoliday[],
): readonly OptionalHolidayEvent[] {
  const events: OptionalHolidayEvent[] = [];
  for (const holiday of holidays) {
    if (holiday.date === null) {
      continue;
    }
    events.push({
      id: -holiday.id,
      title: holiday.name,
      isAllDay: true,
      start: holiday.date,
      startType: 'date',
      end: holiday.date,
      endType: 'date',
    });
  }
  return events;
}

/**
 * `get_special_days_data` (hr_employee.py:10-12): the super result with the
 * optional holidays merged in under 'optionalHolidays'.
 */
export function mergeSpecialDaysData<T extends Record<string, unknown>>(
  base: T,
  optionalHolidays: readonly OptionalHolidayEvent[],
): T & { optionalHolidays: readonly OptionalHolidayEvent[] } {
  return { ...base, optionalHolidays };
}
