// Pure ports of event.event date and time computes.
// Source: odoo-old/addons/event/models/event_event.py (pinned 67611077d3ee)
//   default_get               :41-50
//   _compute_is_ongoing       :372-376
//   _search_is_ongoing        :378-382
//   _compute_field_is_one_day :384-392
//   _compute_is_finished      :394-403
//   _search_is_finished       :405-408
//   _compute_date_tz          :410-416
//   _get_date_range_str       :828-844
// The ORM, context and recordsets stay in the caller; a recordset is one
// value here and the caller loops.

import {
  calendarDayInTimeZone,
  daysBetween,
  monthAfter,
  utcCalendarDay,
  type CalendarDay,
} from './time-zone';

const DAY_MILLISECONDS = 86_400_000;

export interface EventDefaultDates {
  readonly dateBegin: Date;
  readonly dateEnd: Date;
}

/**
 * `default_get` (event_event.py:41-50): the start is now rounded up to the
 * next half hour (seconds dropped) and the end is one day later. Odoo only
 * sets the fields requested and present in `fields`; the caller picks.
 */
export function defaultEventDates(now: Date): EventDefaultDates {
  const dateBegin = new Date(now.getTime());
  dateBegin.setUTCSeconds(0, 0);
  const extraMinutes = (30 - (dateBegin.getUTCMinutes() % 30)) % 30;
  dateBegin.setUTCMinutes(dateBegin.getUTCMinutes() + extraMinutes);
  return { dateBegin, dateEnd: new Date(dateBegin.getTime() + DAY_MILLISECONDS) };
}

export interface OngoingValues {
  readonly dateBegin: Date;
  readonly dateEnd: Date;
  readonly now: Date;
}

/** `_compute_is_ongoing` (event_event.py:372-376): begin <= now < end. */
export function computeIsOngoing(values: OngoingValues): boolean {
  return values.dateBegin <= values.now && values.now < values.dateEnd;
}

/** A search domain: Odoo's list of `(field, operator, value)` triples. */
export type EventDomain = readonly (readonly [string, string, unknown])[];

/** `_search_is_ongoing` (event_event.py:378-382); null is NotImplemented. */
export function searchIsOngoing(operator: string, now: Date): EventDomain | null {
  if (operator !== 'in') {
    return null;
  }
  return [
    ['date_begin', '<=', now],
    ['date_end', '>', now],
  ];
}

export interface OneDayValues {
  readonly dateBegin: Date;
  readonly dateEnd: Date;
  readonly dateTz: string | null;
}

/**
 * `_compute_field_is_one_day` (event_event.py:384-392): both datetimes are
 * read in the event timezone, so an event can begin late and finish early on
 * another timezone's clock yet still be one day.
 */
export function computeIsOneDay(values: OneDayValues): boolean {
  const begin = calendarDayInTimeZone(values.dateBegin, values.dateTz);
  const end = calendarDayInTimeZone(values.dateEnd, values.dateTz);
  return begin.year === end.year && begin.month === end.month && begin.day === end.day;
}

export interface FinishedValues {
  readonly dateEnd: Date | null;
  readonly now: Date;
}

/** `_compute_is_finished` (event_event.py:394-403): end <= now, false without end. */
export function computeIsFinished(values: FinishedValues): boolean {
  if (!values.dateEnd) {
    return false;
  }
  return values.dateEnd <= values.now;
}

/** `_search_is_finished` (event_event.py:405-408); null is NotImplemented. */
export function searchIsFinished(operator: string, now: Date): EventDomain | null {
  if (operator !== 'in') {
    return null;
  }
  return [['date_end', '<=', now]];
}

export interface DateTzValues {
  readonly eventTypeDefaultTimezone: string | null;
  readonly dateTz: string | null;
  readonly userTimezone: string | null;
}

/**
 * `_compute_date_tz` (event_event.py:410-416): the event type timezone wins,
 * then the current value, then the user timezone, then UTC.
 */
export function computeDateTz(values: DateTzValues): string {
  return values.eventTypeDefaultTimezone || values.dateTz || values.userTimezone || 'UTC';
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** babel's medium date for en_US, e.g. 'Mar 1, 2020'. */
function formatMediumDate(day: CalendarDay): string {
  return `${MONTHS[day.month - 1] ?? ''} ${day.day}, ${day.year}`;
}

export interface DateRangeValues {
  readonly dateBegin: Date;
  readonly dateTz: string | null;
  readonly now: Date;
}

/**
 * `_get_date_range_str` (event_event.py:828-844): a relative label for the
 * event start. Both days are read in the event timezone. The final medium
 * date is formatted from the naive UTC value; Odoo's `format_date` converts
 * it to the user timezone first, which is not an input here. Translations are
 * not ported.
 */
export function getDateRangeStr(values: DateRangeValues): string {
  const today = calendarDayInTimeZone(values.now, values.dateTz);
  const eventDay = calendarDayInTimeZone(values.dateBegin, values.dateTz);
  const diffDays = daysBetween(today, eventDay);
  if (diffDays <= 0) {
    return 'today';
  }
  if (diffDays === 1) {
    return 'tomorrow';
  }
  if (diffDays < 7) {
    return `in ${diffDays} days`;
  }
  if (diffDays < 14) {
    return 'next week';
  }
  if (eventDay.month === monthAfter(today)) {
    return 'next month';
  }
  return `on ${formatMediumDate(utcCalendarDay(values.dateBegin))}`;
}
