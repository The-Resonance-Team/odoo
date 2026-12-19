// Pure ports of the time-based scheduling values of Odoo 20
// base_automation (base_automation.py, pinned 67611077d3ee):
//   DATE_RANGE, DATE_RANGE_FACTOR, TIMEDELTA_TYPES :57-79
//   _onchange_trg_date_range_data                  :330-335
//   _compute_trg_date_range_data                  :337-348
//   _compute_trg_date_calendar_id                 :350-355
//   _update_cron interval decision                :639-663
//   _get_cron_interval                            :704-719
// Naive datetimes are Date values whose UTC fields carry the wall clock (the
// repo convention), so dateutil relativedelta arithmetic is done in UTC.

import { isTimeTrigger } from './triggers';

export type TimeRangeType = 'minutes' | 'hour' | 'day' | 'month';

export type CronIntervalType = 'minutes' | 'hours' | 'days' | 'weeks' | 'months';

export interface CronInterval {
  readonly number: number;
  readonly type: CronIntervalType;
}

/** DATE_RANGE_FACTOR (:65-71), the delay of one unit in minutes. */
export const TIME_RANGE_FACTORS: Readonly<Record<TimeRangeType, number>> = {
  minutes: 1,
  hour: 60,
  day: 24 * 60,
  month: 30 * 24 * 60,
};

/** DATE_RANGE_FACTOR[type], with False mapping to 0. */
export function dateRangeFactor(type: TimeRangeType | false): number {
  return type ? TIME_RANGE_FACTORS[type] : 0;
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/**
 * relativedelta(months=n): month arithmetic with the day clamped to the target
 * month, keeping the time of day (dateutil semantics).
 */
export function addMonths(value: Date, months: number): Date {
  const total = value.getUTCFullYear() * 12 + value.getUTCMonth() + months;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const day = Math.min(value.getUTCDate(), daysInMonth(year, month));
  const result = new Date(value.getTime());
  result.setUTCFullYear(year, month, day);
  return result;
}

/**
 * DATE_RANGE[type]: relativedelta(minutes=1 / hours=1 / days=1 / months=1),
 * multiplied by the signed amount and added to the value. False is
 * relativedelta(0).
 */
export function addDateRange(value: Date, type: TimeRangeType | false, amount: number): Date {
  switch (type) {
    case 'minutes':
      return new Date(value.getTime() + amount * 60_000);
    case 'hour':
      return new Date(value.getTime() + amount * 3_600_000);
    case 'day':
      return new Date(value.getTime() + amount * 86_400_000);
    case 'month':
      return addMonths(value, amount);
    default:
      return new Date(value.getTime());
  }
}

export interface AutomationDelay {
  readonly range: number | false;
  /** trg_date_range_type */
  readonly rangeType: TimeRangeType | false;
}

/**
 * _get_cron_interval (:704-719): 10% of the smallest non-zero delay, clamped
 * to [1 minute, 4 hours]; 4 hours when there is no delay. It is expressed in
 * whole hours whenever it is a multiple of 60 minutes.
 */
export function cronIntervalForAutomations(automations: readonly AutomationDelay[]): CronInterval {
  const delays = automations
    .map(
      (automation) =>
        Math.abs(automation.range === false ? 0 : automation.range) *
        dateRangeFactor(automation.rangeType),
    )
    .filter((delay) => delay !== 0);
  const smallest = delays.length > 0 ? Math.min(...delays) : 0;
  let interval =
    delays.length > 0 ? Math.min(Math.max(1, Math.floor(smallest / 10)), 4 * 60) : 4 * 60;
  let type: CronIntervalType = 'minutes';
  if (interval % 60 === 0) {
    interval /= 60;
    type = 'hours';
  }
  return { number: interval, type };
}

/** TIMEDELTA_TYPES (:73-79) as a duration in minutes (months count 30 days). */
export function intervalMinutes(interval: CronInterval): number {
  const perUnit: Readonly<Record<CronIntervalType, number>> = {
    minutes: 1,
    hours: 60,
    days: 24 * 60,
    weeks: 7 * 24 * 60,
    months: 30 * 24 * 60,
  };
  return interval.number * perUnit[interval.type];
}

export interface CronWriteInput {
  readonly hasAutomations: boolean;
  /** The cron's current interval_number / interval_type. */
  readonly actual: CronInterval;
  /** The interval wanted for the current rules. */
  readonly next: CronInterval;
}

export interface CronWrite {
  readonly active: boolean;
  readonly intervalNumber?: number;
  readonly intervalType?: CronIntervalType;
}

/**
 * _update_cron write values (:639-663): the cron is active exactly when a
 * time-based rule exists, and its interval only shrinks (the new delay must be
 * strictly shorter than the current one).
 */
export function cronWriteValues(input: CronWriteInput): CronWrite {
  const values: { active: boolean; intervalNumber?: number; intervalType?: CronIntervalType } = {
    active: input.hasAutomations,
  };
  if (intervalMinutes(input.next) < intervalMinutes(input.actual)) {
    values.intervalNumber = input.next.number;
    values.intervalType = input.next.type;
  }
  return values;
}

export interface DateRangeOnchangeInput {
  readonly trigger: string;
  readonly range: number;
  readonly mode: 'after' | 'before' | false;
}

/**
 * _onchange_trg_date_range_data (:330-335): a negative delay becomes positive,
 * and only on_time flips after/before (any other mode becomes after).
 */
export function onchangeTrgDateRange(input: DateRangeOnchangeInput): {
  readonly range: number;
  readonly mode: 'after' | 'before' | false;
} {
  if (input.range < 0) {
    return {
      range: Math.abs(input.range),
      mode:
        input.trigger === 'on_time' ? (input.mode === 'after' ? 'before' : 'after') : input.mode,
    };
  }
  return { range: input.range, mode: input.mode };
}

export interface DateRangeDataInput {
  readonly trigger: string;
  readonly range: number | false;
  readonly rangeType: TimeRangeType | false;
  readonly rangeMode: 'after' | 'before' | false;
}

export interface DateRangeData {
  readonly range: number | false;
  readonly rangeType: TimeRangeType | false;
  readonly rangeMode: 'after' | 'before' | false;
}

/**
 * _compute_trg_date_range_data (:337-348): non-time triggers clear all three
 * values; a missing unit defaults to hour; a missing mode defaults to after,
 * and any trigger except on_time is forced to after. The last test is Odoo's
 * `trigger not in 'on_time'` substring test, so on_time is the only trigger
 * that keeps before.
 */
export function computeTrgDateRangeData(input: DateRangeDataInput): DateRangeData {
  if (!isTimeTrigger(input.trigger)) {
    return { range: false, rangeType: false, rangeMode: false };
  }
  const rangeType = input.rangeType || 'hour';
  const rangeMode =
    !input.rangeMode || !'on_time'.includes(input.trigger) ? 'after' : input.rangeMode;
  return { range: input.range, rangeType, rangeMode };
}

export interface CalendarKeepInput {
  readonly trigger: string;
  readonly hasDateField: boolean;
  readonly rangeType: TimeRangeType | false;
}

/**
 * _compute_trg_date_calendar_id (:350-355): the calendar is kept only for a
 * time trigger with a date field and a day unit.
 */
export function keepsTrgDateCalendar(input: CalendarKeepInput): boolean {
  return isTimeTrigger(input.trigger) && input.hasDateField && input.rangeType === 'day';
}
