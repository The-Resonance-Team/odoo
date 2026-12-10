// Input and output types of the hr.leave duration ports.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _get_durations   :903-1131
//   _compute_duration :1133-1142
// The ORM values the method reads (calendar hours, work time per day, public
// holidays, ...) are inputs here; the caller resolves them.

import type { CalendarDate } from '@odoo/addon-resource';

import type { RequestUnit } from './allowed-durations';
import type { HalfDayPeriod } from './request-position';

/** `(number_of_days, number_of_hours)`. */
export interface Duration {
  readonly days: number;
  readonly hours: number;
}

/** A global `resource.calendar.leaves` row, its bounds naive UTC. */
export interface PublicHoliday {
  readonly dateFrom: Date;
  readonly dateTo: Date;
  readonly calendarId: bigint | null;
  readonly companyId: bigint | null;
}

/** One `hr.leave` with every ORM value `_get_durations` reads precomputed. */
export interface LeaveDurationInput {
  readonly id: bigint;
  /** `date_from` / `date_to`, naive UTC. */
  readonly dateFrom: Date | null;
  readonly dateTo: Date | null;
  readonly requestDateFrom: CalendarDate | null;
  readonly requestDateTo: CalendarDate | null;
  readonly requestDateFromPeriod: HalfDayPeriod | null;
  readonly requestDateToPeriod: HalfDayPeriod | null;
  readonly requestHourFrom: number;
  readonly requestHourTo: number;
  /** `work_entry_type_request_unit`. */
  readonly requestUnit: RequestUnit;
  /** `work_entry_type_id.count_days_as`: 'working' or 'calendar'. */
  readonly countDaysAs: 'working' | 'calendar';
  /** `work_entry_type_id.count_as`: 'absence', 'working_time', ... */
  readonly countAs: string;
  readonly includePublicHolidaysInDuration: boolean;
  /** `source_leave_id` is set (time rule output). */
  readonly hasSourceLeave: boolean;
  /** `is_time_rule_trimmed` (time rule trimmed the request). */
  readonly isTimeRuleTrimmed: boolean;
  readonly employeeId: bigint | null;
  readonly companyId: bigint | null;
  /** `resource_calendar_id` (or the `resource_calendar` override). */
  readonly calendarId: bigint | null;
  /** Whether a calendar is set at all. */
  readonly hasCalendar: boolean;
  readonly calendarHoursPerDay: number;
  readonly calendarIsFlexible: boolean;
  readonly calendarIsFullyFlexible: boolean;
  /** `employee.resource_calendar_id.hours_per_day`, the rounding fallback. */
  readonly employeeCalendarHoursPerDay?: number;
  /**
   * `employee._get_hours_for_date(request_date_from, count_non_working_days=True)`,
   * the schedule bounds of the first request day as float hours.
   */
  readonly dayHours: readonly [number, number];
  /** `employee._get_tz()`, used to turn public-holiday instants into days. */
  readonly employeeTz: string;
  /** `_list_work_time_per_day(...)[employee]`: (day, hours) of the working days. */
  readonly workTimePerDay: readonly (readonly [CalendarDate, number])[];
  /** `_get_work_days_data_batch(...)[employee]`: days and hours worked. */
  readonly workDaysData: Duration;
  /**
   * The `resource.calendar.leaves` search result for the request period
   * (global holidays, companies of the requests).
   */
  readonly publicHolidays: readonly PublicHoliday[];
  /** `calendar.get_work_hours_count` over the first day, used without employee. */
  readonly todayHours?: number;
  /** `calendar.get_work_hours_count(date_from, date_to, compute_leaves=...)`. */
  readonly workHoursCount?: number;
  /** `check_work_entry_type` argument of `_get_durations`; defaults to true. */
  readonly checkWorkEntryType?: boolean;
}

/** Odoo's `HOURS_PER_DAY` (resource/models/utils.py:8). */
export const HOURS_PER_DAY = 8;
