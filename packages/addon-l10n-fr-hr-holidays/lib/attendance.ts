// Attendance values shared by the French time off ports.
// Source: odoo-old/addons/resource/models/resource_calendar_attendance.py
//   _is_work_period :383-388
//   _filter_by_date :390-411
// and odoo-old/addons/resource/models/resource_calendar.py
//   _works_on_date :1078-1089
// The ORM recordset is a plain array here; date matching is addon-resource.

import { type Attendance, type CalendarDate, filterAttendancesByDate } from '@odoo/addon-resource';

/** `day_period` (resource_calendar_attendance.py selection). */
export type DayPeriod = 'morning' | 'afternoon' | 'full_day';

/** One resource.calendar.attendance reduced to the fields these ports read. */
export interface FrenchAttendance extends Attendance {
  readonly hourFrom: number;
  readonly hourTo: number;
  readonly dayPeriod?: DayPeriod | null;
  /**
   * `_is_work_period()`: always true in resource; hr_work_entry returns false
   * for attendances whose work entry type counts as absence.
   */
  readonly isWorkPeriod?: boolean;
}

/** `_is_work_period()`: the base implementation is always true. */
export function isWorkPeriod(attendance: FrenchAttendance): boolean {
  return attendance.isWorkPeriod ?? true;
}

/** `attendances._filter_by_date(day, additional_filter)`. */
export function attendancesOnDate(
  attendances: readonly FrenchAttendance[],
  day: CalendarDate,
  additionalFilter?: (attendance: FrenchAttendance) => boolean,
): FrenchAttendance[] {
  return filterAttendancesByDate(attendances, day, additionalFilter);
}

/**
 * `_works_on_date` (resource_calendar.py:1078-1089): whether the calendar has a
 * work attendance on `day`. A flexible calendar has no predefined slots and
 * always works; leaves are not considered.
 */
export function worksOnDate(
  attendances: readonly FrenchAttendance[],
  day: CalendarDate,
  isFlexible: boolean,
): boolean {
  if (isFlexible) return true;
  return filterAttendancesByDate(attendances, day, isWorkPeriod).length > 0;
}
