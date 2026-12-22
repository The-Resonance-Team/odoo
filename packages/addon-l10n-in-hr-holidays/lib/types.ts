// Shared input and output types of the l10n_in_hr_holidays ports.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py,
// hr_work_entry_type.py and l10n_in_hr_leave_optional_holiday.py
// (pinned 67611077d3ee). ORM values the methods read are inputs here; the
// caller resolves them from the database.

import type { CalendarDate } from '@odoo/addon-resource';

export type { CalendarDate };

/** `hr.work.entry.type.l10n_in_sandwich_policy` (hr_work_entry_type.py:14-23). */
export type SandwichPolicy = 'full' | 'weekend' | 'public_holiday';

/** `work_entry_type_request_unit` (hr_holidays hr_work_entry_type.request_unit). */
export type RequestUnit = 'day' | 'half_day' | 'hour';

/** `request_date_{from,to}_period`: the half-day period. */
export type HalfDayPeriod = 'am' | 'pm';

/**
 * The `resource.calendar` decisions the sandwich rule reads. Odoo calls
 * `resource_calendar._works_on_date(date)` (resource/models/resource_calendar.py:1078-1089):
 * a work attendance matches the date, and a flexible calendar always works.
 * The caller answers from its calendar rows.
 */
export interface SandwichCalendar {
  readonly worksOnDate: (date: CalendarDate) => boolean;
}

/** `(number_of_days, number_of_hours)`. */
export interface SandwichDuration {
  readonly days: number;
  readonly hours: number;
}

/** One global `resource.calendar.leaves` row: company public holiday, naive UTC bounds. */
export interface PublicHolidayRecord {
  readonly id: bigint;
  readonly companyId: bigint;
  readonly dateFrom: Date;
  readonly dateTo: Date;
}

/** One `hr.leave` with every ORM value the sandwich methods read precomputed. */
export interface SandwichLeave {
  readonly id: bigint;
  readonly employeeId: bigint | null;
  readonly companyId: bigint | null;
  /** `company_id.country_id.code`. */
  readonly companyCountryCode: string | null;
  /** `request_date_from` / `request_date_to`; null on an unsaved request. */
  readonly requestDateFrom: CalendarDate | null;
  readonly requestDateTo: CalendarDate | null;
  readonly requestDateFromPeriod: HalfDayPeriod | null;
  readonly requestDateToPeriod: HalfDayPeriod | null;
  /** `work_entry_type_request_unit`. */
  readonly requestUnit: RequestUnit;
  readonly numberOfDays: number;
  readonly numberOfHours: number;
  /** `_l10n_in_get_default_leave_hours()`: the schedule hours over the request. */
  readonly defaultHours: number;
  /** `work_entry_type_id.l10n_in_is_sandwich_leave`. */
  readonly isSandwichLeave: boolean;
  /** `work_entry_type_id.l10n_in_sandwich_policy`, null reads as 'full'. */
  readonly sandwichPolicy: SandwichPolicy | null;
  /** `work_entry_type_id.include_public_holidays_in_duration`. */
  readonly includePublicHolidaysInDuration: boolean;
  /** `work_entry_type_id.l10n_in_is_limited_to_optional_days`. */
  readonly limitedToOptionalDays: boolean;
  /** `hr.leave.state`: 'draft', 'confirm', 'validate1', 'validate', 'refuse' or 'cancel'. */
  readonly state: string;
  /** `resource_calendar_id`. */
  readonly calendar: SandwichCalendar;
}

/** What `_l10n_in_prepare_sandwich_context` returns. */
export interface SandwichContext {
  /** Indian, sandwich-enabled leaves of the recordset. */
  readonly indianLeaves: readonly SandwichLeave[];
  /** `leaves_dates_by_employee`: employee id to (each covered day to its leave). */
  readonly leavesDatesByEmployee: ReadonlyMap<
    bigint | null,
    ReadonlyMap<CalendarDate, SandwichLeave>
  >;
  /** `public_holidays_dates_by_company`: company id to (each local day to its holiday). */
  readonly publicHolidaysDatesByCompany: ReadonlyMap<
    bigint,
    ReadonlyMap<CalendarDate, PublicHolidayRecord>
  >;
}

/** The ORM collections `_l10n_in_prepare_sandwich_context` is built from. */
export interface SandwichContextInput {
  /** `self`: the leaves being computed. */
  readonly leaves: readonly SandwichLeave[];
  /** `self.ids`, excluded from the sibling leave search. */
  readonly excludedIds: readonly bigint[];
  /**
   * The `hr.leave._read_group` result: the other leaves of the same employees
   * in active states with a sandwich-enabled type (the search domain itself
   * is ORM work the caller does).
   */
  readonly siblingLeaves: readonly SandwichLeave[];
  /** `resource.calendar.leaves` rows with `resource_id = False` of the Indian leaves' companies. */
  readonly publicHolidays: readonly PublicHolidayRecord[];
  /** `res.company.tz` per company id. */
  readonly companyTimezones?: ReadonlyMap<bigint, string | null>;
  /** `env.context['tz']`. */
  readonly contextTz?: string | null;
  /** `env.user.tz`. */
  readonly userTz?: string | null;
}
