// Pure ports of Odoo 20 resource.calendar working-hours computes that the
// resource fields and the resource mixin read.
// Source: odoo-old/addons/resource/models/resource_calendar.py
// (pinned 67611077d3ee)
//   _compute_full_time_required_hours :199-207
//   _compute_days_per_week            :222-232
//   _compute_hours_per_day           :234-237
//   _compute_hours_per_week          :239-247
//   _verify_hours                    :257-265
// Attendance rows and calendar values are inputs: the caller reads them.

export interface CalendarAttendance {
  /** `dayofweek` selection value ('0' is Monday). */
  readonly dayofweek: string;
  /** `duration_hours`. */
  readonly durationHours: number;
  /**
   * `_is_work_period()` (resource_calendar_attendance.py:383-388): true in the
   * base addon; hr_work_entry excludes attendances counted as absence.
   */
  readonly isWorkPeriod?: boolean;
}

function isWorkPeriod(attendance: CalendarAttendance): boolean {
  return attendance.isWorkPeriod ?? true;
}

export interface DaysPerWeekValues {
  readonly calendarType: string;
  readonly attendances: readonly CalendarAttendance[];
  /** The current value, kept unchanged for a non-fixed calendar. */
  readonly currentDaysPerWeek: number;
}

/**
 * `_compute_days_per_week` (resource_calendar.py:222-232): for a fixed
 * calendar, the number of distinct week days with a work attendance. Other
 * calendar types `continue`, leaving the user-set value untouched.
 */
export function computeDaysPerWeek(values: DaysPerWeekValues): number {
  if (values.calendarType !== 'fixed') {
    return values.currentDaysPerWeek;
  }
  return new Set(values.attendances.filter(isWorkPeriod).map((attendance) => attendance.dayofweek))
    .size;
}

export interface HoursPerWeekValues {
  readonly calendarType: string;
  readonly attendances: readonly CalendarAttendance[];
  /** The current value, kept unchanged for a non-fixed calendar. */
  readonly currentHoursPerWeek: number;
}

/**
 * `_compute_hours_per_week` (resource_calendar.py:239-247): for a fixed
 * calendar, the sum of the work attendances' `duration_hours`. Other calendar
 * types keep their user-set value.
 */
export function computeHoursPerWeek(values: HoursPerWeekValues): number {
  if (values.calendarType !== 'fixed') {
    return values.currentHoursPerWeek;
  }
  return values.attendances
    .filter(isWorkPeriod)
    .reduce((total, attendance) => total + attendance.durationHours, 0);
}

/**
 * `_compute_hours_per_day` (resource_calendar.py:234-237): the average hours
 * per working day, 0 without any working day.
 */
export function computeHoursPerDay(hoursPerWeek: number, daysPerWeek: number): number {
  return daysPerWeek ? hoursPerWeek / daysPerWeek : 0;
}

export interface FullTimeHoursValues {
  /** `reference_calendar_id.hours_per_week`; null when no reference calendar. */
  readonly referenceCalendarHoursPerWeek: number | null;
  /** `company_id.resource_calendar_id.hours_per_week`; null when either is unset. */
  readonly companyCalendarHoursPerWeek: number | null;
  readonly hoursPerWeek: number;
}

/**
 * `_compute_full_time_required_hours` (resource_calendar.py:199-207): the
 * reference calendar hours, else the company default calendar hours, else the
 * calendar's own hours. The choice is by record, hence null means unset: a
 * calendar whose hours are 0 still wins when the record exists.
 */
export function computeFullTimeRequiredHours(values: FullTimeHoursValues): number {
  if (values.referenceCalendarHoursPerWeek !== null) {
    return values.referenceCalendarHoursPerWeek;
  }
  if (values.companyCalendarHoursPerWeek !== null) {
    return values.companyCalendarHoursPerWeek;
  }
  return values.hoursPerWeek;
}

export const HOURS_PER_WEEK_ERROR = 'Hours per week must be between 0 and 168.';
export const HOURS_PER_DAY_ERROR = 'Average hours per day must be between 0 and 24.';

export interface CalendarHoursCheckValues {
  readonly calendarType: string;
  readonly hoursPerWeek: number;
  readonly hoursPerDay: number;
}

/**
 * `_verify_hours` (resource_calendar.py:257-265): fixed calendars derive their
 * hours from attendances and are skipped; otherwise the weekly hours must be
 * within [0, 168] and the daily average within [0, 24], weekly first.
 */
export function checkCalendarHours(values: CalendarHoursCheckValues): string | null {
  if (values.calendarType === 'fixed') {
    return null;
  }
  if (values.hoursPerWeek < 0 || values.hoursPerWeek > 168) {
    return HOURS_PER_WEEK_ERROR;
  }
  if (values.hoursPerDay < 0 || values.hoursPerDay > 24) {
    return HOURS_PER_DAY_ERROR;
  }
  return null;
}
