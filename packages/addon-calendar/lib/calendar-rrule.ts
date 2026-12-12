// Pure ports of Odoo 20 calendar.recurrence dateutil rule parameters and
// period starts. Source: odoo-old/addons/calendar/models/calendar_recurrence.py
// (pinned 67611077d3ee). The dateutil rrule object and ORM wiring stay in the
// caller; docs/diff/calendar.md maps every method.

import type { CalendarDate } from '@odoo/addon-mail';

import type {
  EndType,
  MonthBy,
  RruleFreq,
  RruleType,
  RruleWeekday,
  WeekdaySelection,
} from './calendar-recurrence';
import { MAX_RECURRENT_EVENT, RRULE_WEEKDAYS, freqToRrule } from './calendar-recurrence';
import { wallOffset } from './datetime';

export interface StartOfPeriodInput {
  /** Naive datetime (or a date at UTC midnight when `isDate`). */
  readonly dt: Date;
  readonly rruleType: RruleType | null;
  /** `res.lang.week_start`, '1' (Monday) to '7' (Sunday). */
  readonly weekStart: number;
  readonly timeZone: string;
  /** Odoo passes a `date` for all-day events and skips the DST check then. */
  readonly isDate?: boolean;
}

/**
 * `_get_start_of_period` (:453-471): the start of the recurrence period
 * containing `dt` (most recent week start for weekly, first of month for
 * monthly, else `dt`), except that a DST change between the two dates keeps
 * `dt` (the "going too far back in time" guard).
 */
export function computeStartOfPeriod(input: StartOfPeriodInput): Date {
  const { dt, rruleType, weekStart, timeZone, isDate = false } = input;
  let start: Date;
  if (rruleType === 'weekly') {
    const target = weekStart - 1;
    const current = (dt.getUTCDay() + 6) % 7;
    const daysBack = (current - target + 7) % 7;
    start = new Date(dt.getTime() - daysBack * 86_400_000);
  } else if (rruleType === 'monthly') {
    start = new Date(
      Date.UTC(
        dt.getUTCFullYear(),
        dt.getUTCMonth(),
        1,
        dt.getUTCHours(),
        dt.getUTCMinutes(),
        dt.getUTCSeconds(),
        dt.getUTCMilliseconds(),
      ),
    );
  } else {
    start = dt;
  }
  if (!isDate && wallOffset(dt, timeZone) !== wallOffset(start, timeZone)) {
    return dt;
  }
  return start;
}

export interface RruleSerializeInput {
  readonly interval: number;
  readonly endType: EndType | null;
  readonly count: number;
}

/**
 * The validation half of `_rrule_serialize` (:385-396): Odoo raises UserError
 * for a non-positive interval or a non-positive repetition count. The rule
 * string itself comes from dateutil's rrule repr and is not reproduced.
 */
export function checkRruleSerialize(input: RruleSerializeInput): string | null {
  if (input.interval <= 0) return 'The interval cannot be negative.';
  if (input.endType === 'count' && input.count <= 0) {
    return 'The number of repetitions cannot be negative.';
  }
  return null;
}

export interface RruleWeekdaySpec {
  readonly weekday: RruleWeekday;
  /** dateutil's `n` for `MO(+2)`; absent for a plain weekday. */
  readonly n?: number;
}

export interface RruleParamsInput {
  readonly rruleType: RruleType | null;
  readonly interval: number;
  readonly monthBy: MonthBy;
  readonly day: number;
  readonly weekday: WeekdaySelection | null;
  readonly byday: string | null;
  readonly weekdays: readonly RruleWeekday[];
  /** `res.lang.week_start`, '1' (Monday) to '7' (Sunday). */
  readonly weekStart: number;
  readonly endType: EndType | null;
  readonly count: number;
  readonly until: CalendarDate | null;
  /** `calendar.max_recurrence_years` config parameter; Odoo's default is 15. */
  readonly limitYears?: number;
  readonly dtstart?: Date | null;
}

export interface RruleParams {
  readonly freq: RruleFreq;
  readonly dtstart: Date | null;
  readonly interval: number;
  readonly bymonthday?: number;
  readonly byweekday?: readonly RruleWeekdaySpec[];
  /** Week start as dateutil's 0-based weekday (Monday 0). */
  readonly wkst?: number;
  readonly count?: number;
  /** `datetime.combine(until, time.max)`; microseconds are truncated to ms. */
  readonly until?: Date;
}

/**
 * `_get_rrule` (:590-633): the dateutil rrule parameters Odoo builds from the
 * recurrence fields, including the occurrence horizon for `forever` rules.
 * The rrule object itself (occurrence expansion) is not reproduced.
 * Throws the UserError message when a weekly rule has no weekday.
 */
export function computeRruleParams(input: RruleParamsInput): RruleParams {
  const freq = input.rruleType;
  if (freq == null) {
    throw new Error('no recurrence type');
  }
  const params: {
    freq: RruleFreq;
    dtstart: Date | null;
    interval: number;
    bymonthday?: number;
    byweekday?: RruleWeekdaySpec[];
    wkst?: number;
    count?: number;
    until?: Date;
  } = {
    freq: freqToRrule(freq),
    dtstart: input.dtstart ?? null,
    interval: input.interval,
  };
  if (freq === 'monthly' && input.monthBy === 'date') {
    params.bymonthday = input.day;
  } else if (freq === 'monthly' && input.monthBy === 'day') {
    params.byweekday = [
      { weekday: RRULE_WEEKDAYS[input.weekday ?? 'MON'], n: Number(input.byday ?? 1) },
    ];
  } else if (freq === 'weekly') {
    if (input.weekdays.length === 0) {
      throw new Error('You have to choose at least one day in the week');
    }
    params.byweekday = input.weekdays.map((weekday) => ({ weekday }));
    params.wkst = input.weekStart - 1;
  }

  const limitYears = input.limitYears ?? 15;
  if (input.endType === 'count') {
    params.count = Math.min(input.count, MAX_RECURRENT_EVENT);
  } else if (input.endType === 'forever') {
    if (freq === 'yearly') {
      params.count = Math.min(limitYears, MAX_RECURRENT_EVENT);
    } else if (freq === 'monthly') {
      params.count = Math.min(limitYears * 12, MAX_RECURRENT_EVENT);
    } else if (freq === 'weekly') {
      const weekdays = input.weekdays.length;
      const weeks = Math.floor((limitYears * 365) / 7);
      params.count = Math.min(
        Math.floor((weeks * weekdays) / Math.max(input.interval, 1)),
        MAX_RECURRENT_EVENT,
      );
    } else {
      params.count = Math.min(
        Math.floor((limitYears * 365) / Math.max(input.interval, 1)),
        MAX_RECURRENT_EVENT,
      );
    }
  } else if (input.endType === 'end_date' && input.until) {
    params.until = endOfDay(input.until);
  }
  return params;
}

function endOfDay(value: CalendarDate): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`invalid calendar date ${JSON.stringify(value)}`);
  return new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59, 999),
  );
}
