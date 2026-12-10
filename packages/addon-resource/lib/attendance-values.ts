// Pure port of the Odoo 20 resource.calendar.attendance computes.
// Source: odoo-old/addons/resource/models/resource_calendar_attendance.py
// (pinned 67611077d3ee). Recordsets, ORM context, cache and DML stay in the
// caller.

import { MAX_DATE, addDays, compareDates, dayNumber, fromDayNumber, weekday } from './plain-date';

export type DayPeriod = 'full_day' | 'morning' | 'afternoon';

/**
 * `_compute_duration_based` (resource_calendar_attendance.py:300-303): a line
 * without a from/to hour is duration based.
 */
export function computeDurationBased(hourFrom: number, hourTo: number): boolean {
  return !hourFrom && !hourTo;
}

export interface DayPeriodValues {
  readonly durationHours: number;
  readonly hourFrom: number;
  readonly hourTo: number;
  /** `calendar_id.hours_per_day`. */
  readonly calendarHoursPerDay: number;
  readonly durationBased: boolean;
}

/**
 * `_compute_day_period` (resource_calendar_attendance.py:305-316): a long or
 * duration-based line is a full day; a timed line is afternoon when it starts
 * after noon or is closer to noon at its start than at its end, morning
 * otherwise.
 */
export function computeDayPeriod(values: DayPeriodValues): DayPeriod {
  if (values.durationHours > 0.75 * values.calendarHoursPerDay || values.durationBased) {
    return 'full_day';
  }
  if (values.hourFrom && values.hourTo) {
    if (values.hourFrom > 12 || 12 - values.hourFrom <= values.hourTo - 12) {
      return 'afternoon';
    }
    return 'morning';
  }
  return 'morning';
}

/**
 * `_compute_dayofweek` (resource_calendar_attendance.py:318-324): a dated
 * line follows its date (Monday is 0); an undated one keeps its value, or
 * defaults to Monday.
 */
export function computeDayofweek(date: Date | null, currentDayofweek: string | null): string {
  if (date) {
    return String(weekday(date));
  }
  return currentDayofweek || '0';
}

export interface DurationHoursValues {
  readonly durationBased: boolean;
  readonly hourFrom: number;
  readonly hourTo: number;
}

/**
 * `_compute_duration_hours` (resource_calendar_attendance.py:326-330):
 * time-based lines get `max(0, hour_to - hour_from)`; a duration-based line
 * is left unchanged (undefined).
 */
export function computeDurationHours(values: DurationHoursValues): number | undefined {
  if (values.durationBased) {
    return undefined;
  }
  return Math.max(0, values.hourTo - values.hourFrom);
}

export interface HoursValues {
  readonly hourFrom: number;
  readonly hourTo: number;
}

/**
 * `_compute_hours` (resource_calendar_attendance.py:332-336): a
 * duration-based line resets both bounds to 0; otherwise unchanged.
 */
export function computeHours(durationBased: boolean): HoursValues | undefined {
  return durationBased ? { hourFrom: 0, hourTo: 0 } : undefined;
}

export interface RecurrencyUntilValues {
  readonly recurrency: boolean;
  readonly recurrencyEndType: 'forever' | 'times' | 'date' | string | null;
  readonly recurrencyType: 'days' | 'weeks' | string | null;
  readonly recurrencyInterval: number | null;
  readonly recurrencyCount: number | null;
  readonly date: Date | null;
  readonly currentUntil: Date | null;
  /** `date.today()`; passed in to keep the compute pure. */
  readonly today: Date;
}

/**
 * `_compute_recurrency_until` (resource_calendar_attendance.py:338-350).
 * Returns null for an explicitly assigned False and undefined when Python's
 * `match` falls through and leaves the field unchanged.
 */
export function computeRecurrencyUntil(values: RecurrencyUntilValues): Date | null | undefined {
  if (!values.recurrency) {
    return values.date;
  }
  switch (values.recurrencyEndType) {
    case 'date':
      if (values.currentUntil && compareDates(values.currentUntil, MAX_DATE) === 0) {
        return fromDayNumber(dayNumber(values.today));
      }
      return undefined;
    case 'times':
      if (
        values.date &&
        values.recurrencyType &&
        values.recurrencyInterval &&
        values.recurrencyCount
      ) {
        const daysPerUnit = values.recurrencyType === 'weeks' ? 7 : 1;
        return addDays(
          values.date,
          daysPerUnit * values.recurrencyInterval * (values.recurrencyCount - 1),
        );
      }
      return undefined;
    case 'forever':
      return MAX_DATE;
    default:
      return undefined;
  }
}
