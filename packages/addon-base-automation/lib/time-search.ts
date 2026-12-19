// Pure ports of the time-based record search of Odoo 20 base_automation
// (base_automation.py, pinned 67611077d3ee):
//   _search_time_based_automation_records :1077-1158
// The ORM search, the domain evaluation by safe_eval and the calendar's
// plan_days are the caller's; this module computes the date windows and the
// calendar comparison. Naive datetimes are Date values whose UTC fields carry
// the wall clock (the repo convention).

import { addDateRange, type TimeRangeType } from './time-range';

export interface TimeWindow {
  readonly lower: Date;
  readonly lowerInclusive: boolean;
  readonly upper: Date;
  readonly upperInclusive: boolean;
}

export interface TimeSearchInput {
  /** The cron time (now). */
  readonly until: Date;
  /** automation.last_run; null uses Odoo's epoch default. */
  readonly lastRun: Date | null;
  /** trg_date_range, always positive in practice. */
  readonly range: number;
  readonly rangeType: TimeRangeType | false;
  readonly rangeMode: 'after' | 'before' | false;
  /** The trigger date field's type. */
  readonly fieldType: 'date' | 'datetime';
  /** date_field.name == 'date_automation_last' and the model has create_date. */
  readonly isDateAutomationLast: boolean;
  /** Today's calendar date, for the date_automation_last fallback (see below). */
  readonly today: Date;
}

export interface TimeSearchPlan {
  /** Domain on the trigger date field. */
  readonly window: TimeWindow;
  /** Additional OR (date field is False AND create_date in this window). */
  readonly createDateWindow?: TimeWindow;
}

/** Midnight of the value's wall-clock day. */
function startOfDay(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

/**
 * _search_time_based_automation_records (:1077-1158): the time domain of one
 * automation rule.
 *   range_sign = 1 if mode == 'before' else -1; date_range = sign * range
 *   relative_offset = DATE_RANGE[range_type] * date_range
 *   relative_until = until + offset; relative_last_run = last_run + offset
 * A date field uses (field > last.date()) & (field <= until.date()); a
 * datetime uses (field >= last) & (field < until).
 * With date_automation_last, the fallback for unset values is an OR with
 * create_date bounded by the same lower bound and, for a date field, by
 * relative_until.today() -- Odoo calls today() on the instance, which returns
 * the current date, hence the explicit `today` input.
 */
export function computeTimeSearchPlan(input: TimeSearchInput): TimeSearchPlan {
  const lastRun = input.lastRun ?? new Date(0);
  const rangeSign = input.rangeMode === 'before' ? 1 : -1;
  const dateRange = rangeSign * input.range;
  const relativeUntil = addDateRange(input.until, input.rangeType, dateRange);
  const relativeLastRun = addDateRange(lastRun, input.rangeType, dateRange);

  if (input.fieldType === 'date') {
    const lower = startOfDay(relativeLastRun);
    const upper = startOfDay(relativeUntil);
    const window: TimeWindow = {
      lower,
      lowerInclusive: false,
      upper,
      upperInclusive: true,
    };
    if (!input.isDateAutomationLast) {
      return { window };
    }
    return {
      window,
      createDateWindow: {
        lower,
        lowerInclusive: false,
        upper: startOfDay(input.today),
        upperInclusive: true,
      },
    };
  }

  const window: TimeWindow = {
    lower: relativeLastRun,
    lowerInclusive: true,
    upper: relativeUntil,
    upperInclusive: false,
  };
  if (!input.isDateAutomationLast) {
    return { window };
  }
  return {
    window,
    createDateWindow: {
      lower: relativeLastRun,
      lowerInclusive: true,
      upper: relativeUntil,
      upperInclusive: false,
    },
  };
}

export interface CalendarFilterInput<R> {
  readonly records: readonly R[];
  /** The signed delay in days (date_range). */
  readonly dateRange: number;
  readonly until: Date;
  readonly lastRun: Date;
  /** resource.calendar.plan_days(days, value, compute_leaves=True). */
  readonly planDays: (days: number, value: Date) => Date | false;
  readonly getCalendarId: (record: R) => number;
  /** get_record_dt: the field value (or create_date fallback), null if unset. */
  readonly getRecordDate: (record: R) => Date | null;
}

/**
 * _search_time_based_automation_records calendar branch (:1110-1148): when the
 * rule has a calendar and a day unit, plan_days maps the delay and the bounds
 * onto working days per calendar, and a record is kept when
 * past_last_run <= record_date < past_until. Odoo caches both planned values
 * per calendar, in that order, so planDays runs once per calendar.
 */
export function filterCalendarRecords<R>(input: CalendarFilterInput<R>): R[] {
  const pastUntil = new Map<number, Date | false>();
  const pastLastRun = new Map<number, Date | false>();
  return input.records.filter((record) => {
    const recordDate = input.getRecordDate(record);
    if (!recordDate) {
      return false;
    }
    const calendarId = input.getCalendarId(record);
    if (!pastUntil.has(calendarId)) {
      pastUntil.set(calendarId, input.planDays(input.dateRange, input.until));
      pastLastRun.set(calendarId, input.planDays(input.dateRange, input.lastRun));
    }
    const until = pastUntil.get(calendarId);
    const lastRun = pastLastRun.get(calendarId);
    return (
      Boolean(lastRun) &&
      Boolean(until) &&
      (lastRun as Date).getTime() <= recordDate.getTime() &&
      recordDate.getTime() < (until as Date).getTime()
    );
  });
}
