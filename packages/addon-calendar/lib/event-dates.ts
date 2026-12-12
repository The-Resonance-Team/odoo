// Pure ports of the calendar.event date, duration and stop computes.
// Source: odoo-old/addons/calendar/models/calendar_event.py (pinned
// 67611077d3ee)
//   _compute_dates    :506-519
//   _compute_duration :521-524
//   _compute_stop     :543-559
//   _inverse_dates    :574-607
//   _get_duration     :2140-2145
// Naive UTC datetimes are Date objects and dates are CalendarDate strings
// (the repo convention); recordsets, the ORM, context and writes stay in the
// caller.

import type { CalendarDate } from '@odoo/addon-mail';

import { pythonRound } from './python-round';

/** Odoo `datetime.date()` on a naive UTC datetime: the UTC calendar day. */
function utcDateOf(instant: Date): CalendarDate {
  const year = String(instant.getUTCFullYear()).padStart(4, '0');
  const month = String(instant.getUTCMonth() + 1).padStart(2, '0');
  const day = String(instant.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** `fields.Datetime.from_string(value)`: a date becomes midnight. */
function toDatetime(value: CalendarDate | Date): Date {
  if (value instanceof Date) {
    return value;
  }
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** `datetime.replace(hour=hour)` on a naive value: its UTC fields are the wall clock. */
function atHour(instant: Date, hour: number): Date {
  const result = new Date(instant.getTime());
  result.setUTCHours(hour);
  return result;
}

export interface EventDateValues {
  readonly allday: boolean;
  /** `start`, a naive UTC datetime; null for Odoo's False. */
  readonly start: Date | null;
  readonly stop: Date | null;
}

export interface EventDates {
  readonly startDate: CalendarDate | null;
  readonly stopDate: CalendarDate | null;
}

/**
 * `_compute_dates` (calendar_event.py:506-519): an all-day event with both
 * datetimes exposes their dates; anything else clears both date fields.
 */
export function computeEventDates(values: EventDateValues): EventDates {
  if (values.allday && values.start && values.stop) {
    return { startDate: utcDateOf(values.start), stopDate: utcDateOf(values.stop) };
  }
  return { startDate: null, stopDate: null };
}

export interface EventDurationValues {
  readonly start: Date | null;
  readonly stop: Date | null;
}

/**
 * `_compute_duration` (calendar_event.py:521-524) through `_get_duration`
 * (:2140-2145): the hours between the two datetimes rounded to two decimals;
 * zero when either is missing.
 */
export function computeEventDuration(values: EventDurationValues): number {
  if (!values.start || !values.stop) {
    return 0;
  }
  const seconds = (values.stop.getTime() - values.start.getTime()) / 1000;
  return pythonRound(seconds / 3600, 2);
}

export interface EventStopValues {
  readonly start: Date | null;
  /** `duration` in hours; null or zero falls back to one hour. */
  readonly duration: number | null;
  readonly allday: boolean;
}

/**
 * `_compute_stop` (calendar_event.py:543-559): the start plus the duration in
 * whole minutes (half to even), an all-day event ending one second earlier.
 * A missing start gives Odoo's False.
 */
export function computeEventStop(values: EventStopValues): Date | null {
  if (!values.start) {
    return null;
  }
  const minutes = pythonRound((values.duration || 1.0) * 60);
  const stop = new Date(values.start.getTime() + minutes * 60_000);
  return values.allday ? new Date(stop.getTime() - 1000) : stop;
}

export interface DateInverseValues {
  readonly allday: boolean;
  /** `start_date` / `stop_date`, null for Odoo's False. */
  readonly startDate: CalendarDate | null;
  readonly stopDate: CalendarDate | null;
  /** `start` / `stop`, naive UTC datetimes, null for Odoo's False. */
  readonly start: Date | null;
  readonly stop: Date | null;
}

/** The `write` values `_inverse_dates` produces. */
export interface DateInversePlan {
  readonly start?: Date;
  readonly stop?: Date;
  readonly startDate?: CalendarDate;
  readonly stopDate?: CalendarDate;
}

/**
 * `_inverse_dates` (calendar_event.py:574-607): editing the date fields of
 * an all-day event writes 8:00/18:00 datetimes when both dates are set,
 * otherwise the date fields themselves. Non-all-day events write nothing.
 * Odoo raises when a side has neither a date nor a datetime; the port leaves
 * that key out of the plan.
 */
export function planDateInverse(values: DateInverseValues): DateInversePlan {
  if (!values.allday) {
    return {};
  }
  const startSource = values.startDate ?? values.start;
  const stopSource = values.stopDate ?? values.stop;
  const startAt = startSource ? atHour(toDatetime(startSource), 8) : null;
  const stopAt = stopSource ? atHour(toDatetime(stopSource), 18) : null;
  if (values.startDate && values.stopDate) {
    return {
      ...(startAt ? { start: startAt } : {}),
      ...(stopAt ? { stop: stopAt } : {}),
    };
  }
  return {
    ...(startAt ? { startDate: utcDateOf(startAt) } : {}),
    ...(stopAt ? { stopDate: utcDateOf(stopAt) } : {}),
  };
}
