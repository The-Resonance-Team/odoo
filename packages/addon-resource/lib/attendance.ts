// Pure ports of the resource.calendar.attendance date selection and of the
// resource.calendar attendance helpers.
// Source: odoo-old/addons/resource/models/resource_calendar_attendance.py
//   _to_dict_fields, _to_dict :364-380
//   _filter_by_date          :390-411
// and odoo-old/addons/resource/models/resource_calendar.py
//   _get_attendances_to_unlink :124-137
//   _get_default_attendance_ids:875-889
//   _get_attendances_by_date   :1091-1135
//
// Attendances are plain values: no ORM, recordset, search domain or DML. The
// caller resolves dates, applies the search domain and executes the commands.

import type { CalendarDate } from './calendar-date';
import { calendarDaysBetween, iterateCalendarDays, weekdayOf } from './calendar-date';

/** resource.calendar.calendar_type. */
export type CalendarType = 'fixed' | 'variable' | 'undefined';

/** Plain values of a resource.calendar.attendance record. */
export interface Attendance {
  /** Dated (variable) attendance; null for the weekly fixed pattern. */
  readonly date?: CalendarDate | null;
  /** '0' (Monday) .. '6' (Sunday); required for undated attendances. */
  readonly dayofweek?: string | null;
  readonly recurrency?: boolean;
  readonly recurrencyType?: 'days' | 'weeks';
  readonly recurrencyInterval?: number;
  /** Upper bound of the recurrence; '9999-12-31' stands for date.max (forever). */
  readonly recurrencyUntil?: CalendarDate | null;
  readonly recurrencyExcludedOccurences?: readonly CalendarDate[] | null;
  readonly hourFrom?: number;
  readonly hourTo?: number;
  readonly durationHours?: number;
  readonly durationBased?: boolean;
}

/**
 * _filter_by_date (resource_calendar_attendance.py:390-411): whether the
 * attendance applies on `day`. A recurring attendance applies on an
 * occurrence of its rule inside [date, recurrency_until], unless excluded; a
 * dated one on its date; an undated one on its weekday.
 */
export function matchesAttendanceDate<A extends Attendance>(
  attendance: A,
  day: CalendarDate,
  extraFilter?: (attendance: A) => boolean,
): boolean {
  if (extraFilter && !extraFilter(attendance)) return false;
  if (attendance.recurrency) {
    const interval = attendance.recurrencyInterval;
    const start = attendance.date;
    const until = attendance.recurrencyUntil;
    // Odoo compares real dates: a recurring attendance always has both.
    if (!interval || !start || !until) return false;
    if ((attendance.recurrencyExcludedOccurences ?? []).includes(day)) return false;
    if (!(start <= day && day <= until)) return false;
    const elapsedDays = calendarDaysBetween(start, day);
    if (attendance.recurrencyType === 'days') return elapsedDays % interval === 0;
    return elapsedDays % 7 === 0 && Math.trunc(elapsedDays / 7) % interval === 0;
  }
  return attendance.date ? attendance.date === day : attendance.dayofweek === weekdayOf(day);
}

/** `attendances._filter_by_date(day)`: the attendances applying on `day`, in order. */
export function filterAttendancesByDate<A extends Attendance>(
  attendances: readonly A[],
  day: CalendarDate,
  extraFilter?: (attendance: A) => boolean,
): A[] {
  return attendances.filter((attendance) => matchesAttendanceDate(attendance, day, extraFilter));
}

/**
 * _get_attendances_by_date (resource_calendar.py:1091-1135): the attendances
 * applying on each day of [dateFrom, dateTo] (both included), with one key per
 * day. The Odoo search is the caller's: pass the attendances it would return
 * (or all of them, `domain` filters them) and the recurrence is applied here.
 */
export function getAttendancesByDate<A extends Attendance>(
  attendances: readonly A[],
  dateFrom: CalendarDate,
  dateTo: CalendarDate,
  domain?: (attendance: A) => boolean,
): Map<CalendarDate, A[]> {
  const result = new Map<CalendarDate, A[]>();
  const selected = domain ? attendances.filter(domain) : [...attendances];
  const recurrent = selected.filter((attendance) => attendance.recurrency);
  const adHoc = new Map<string, A[]>();
  for (const attendance of selected) {
    if (attendance.recurrency) continue;
    const key = attendance.date ?? attendance.dayofweek;
    if (!key) continue;
    const group = adHoc.get(key);
    if (group) group.push(attendance);
    else adHoc.set(key, [attendance]);
  }
  for (const day of iterateCalendarDays(dateFrom, dateTo)) {
    result.set(day, [
      ...(adHoc.get(day) ?? []),
      ...(adHoc.get(weekdayOf(day)) ?? []),
      ...filterAttendancesByDate(recurrent, day),
    ]);
  }
  return result;
}

/**
 * _get_attendances_to_unlink (resource_calendar.py:124-137): the attendances
 * that do not fit the calendar type and must be dropped. 'undefined' has no
 * attendance, 'fixed' only undated weekly lines and 'variable' only dated ones.
 * Odoo's `next_calendar_type or attendance.calendar_id.calendar_type` is a
 * single type here because all attendances belong to the calendar.
 */
export function getAttendancesToUnlink<A extends Attendance>(
  attendances: readonly A[],
  calendarType: CalendarType,
  nextCalendarType?: CalendarType | null,
): A[] {
  const type = nextCalendarType || calendarType;
  return attendances.filter((attendance) => {
    if (type === 'undefined') return true;
    return type === 'fixed' ? Boolean(attendance.date) : !attendance.date;
  });
}

/** The values _to_dict reads when attendances are copied to another calendar. */
export interface AttendanceCreateValues {
  /** Subclasses read more fields (hr_work_entry adds work_entry_type_id). */
  readonly [field: string]: unknown;
  readonly date?: CalendarDate | null;
  readonly dayofweek?: string | null;
  readonly dayPeriod?: 'morning' | 'afternoon' | 'full_day' | null;
  readonly durationHours?: number;
  readonly hourFrom?: number;
  readonly hourTo?: number;
  readonly sequence?: number;
}

/** One2many command: Odoo's Command.clear() or Command.create(values). */
export type AttendanceCommand =
  | { readonly operation: 'clear' }
  | { readonly operation: 'create'; readonly values: AttendanceCreateValues };

/** The company calendar whose attendances are copied (`company_id.resource_calendar_id`). */
export interface CompanyCalendar {
  readonly calendarType: CalendarType;
  readonly attendances: readonly AttendanceCreateValues[];
}

/**
 * _get_default_attendance_ids (resource_calendar.py:875-889): clear the lines
 * and copy the company's fixed-calendar attendances, or create five
 * duration-based 8-hour days (Monday to Friday).
 */
export function getDefaultAttendanceIds(
  companyCalendar?: CompanyCalendar | null,
): AttendanceCommand[] {
  const clear: AttendanceCommand = { operation: 'clear' };
  if (
    companyCalendar &&
    companyCalendar.calendarType === 'fixed' &&
    companyCalendar.attendances.length > 0
  ) {
    return [
      clear,
      ...companyCalendar.attendances.map((values) => ({ operation: 'create' as const, values })),
    ];
  }
  return [
    clear,
    ...[0, 1, 2, 3, 4].map((dayofweek) => ({
      operation: 'create' as const,
      values: { dayofweek: String(dayofweek), durationHours: 8, hourFrom: 0, hourTo: 0 },
    })),
  ];
}
