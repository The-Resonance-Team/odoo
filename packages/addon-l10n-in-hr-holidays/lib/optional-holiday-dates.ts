// Pure port of the optional holiday dates constraint.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py:46-77
//   _l10n_in_check_optional_holiday_request_dates
// (pinned 67611077d3ee). The optional holiday _read_group is an input: the
// caller passes the holiday days it found between the request bounds.

import { Intervals } from '@odoo/addon-resource';

import type { CalendarDate } from './types';

/** One leave as the constraint reads it. */
export interface OptionalHolidayDateLeave {
  readonly id: bigint;
  /** `display_name`, used in the error message. */
  readonly displayName: string;
  readonly limitedToOptionalDays: boolean;
  readonly requestDateFrom: CalendarDate | null;
  readonly requestDateTo: CalendarDate | null;
}

export interface OptionalHolidayDateCheckInput {
  readonly leaves: readonly OptionalHolidayDateLeave[];
  /** The `l10n.in.hr.leave.optional.holiday` days within the request bounds. */
  readonly optionalHolidayDates: readonly CalendarDate[];
}

export interface OptionalHolidayDateCheckResult {
  readonly invalidLeaveIds: readonly bigint[];
  readonly invalidLeaveNames: readonly string[];
  /** Odoo's validation message, or null when every checked leave is covered. */
  readonly message: string | null;
}

/** `datetime.combine(date, time.min)`, carried as a UTC instant. */
function dayStart(date: CalendarDate): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/** `datetime.combine(date, time.max)` at Date precision (23:59:59.999). */
function dayEnd(date: CalendarDate): Date {
  return new Date(`${date}T23:59:59.999Z`);
}

/** Odoo's `sum_intervals`: the total length of the intervals in seconds. */
function sumIntervalSeconds(intervals: Intervals<Date, null>): number {
  let total = 0;
  for (const [start, stop] of intervals) {
    total += (stop.getTime() - start.getTime()) / 1000;
  }
  return total;
}

/** Python's `round(value, 2)` for the values here (whole-second lengths). */
function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * `_l10n_in_check_optional_holiday_request_dates` (hr_leave.py:46-77): every
 * leave of a type limited to optional days must lie entirely on optional
 * holidays. Each leave is an interval from its first day's midnight to its
 * last day's `time.max`, intersected with the holiday days; a shorter
 * intersection is invalid. Returns the invalid leaves and Odoo's message
 * instead of raising. Leaves without request dates are skipped where Odoo
 * would raise.
 */
export function checkOptionalHolidayRequestDates(
  input: OptionalHolidayDateCheckInput,
): OptionalHolidayDateCheckResult {
  const leavesToCheck = input.leaves.filter(
    (
      leave,
    ): leave is OptionalHolidayDateLeave & {
      requestDateFrom: CalendarDate;
      requestDateTo: CalendarDate;
    } =>
      leave.limitedToOptionalDays && leave.requestDateFrom !== null && leave.requestDateTo !== null,
  );
  if (leavesToCheck.length === 0) {
    return { invalidLeaveIds: [], invalidLeaveNames: [], message: null };
  }
  const dateFrom = leavesToCheck
    .map((leave) => leave.requestDateFrom)
    .reduce((left, right) => (left <= right ? left : right));
  const dateTo = leavesToCheck
    .map((leave) => leave.requestDateTo)
    .reduce((left, right) => (left >= right ? left : right));
  const holidayDates = [...new Set(input.optionalHolidayDates)].filter(
    (date) => date >= dateFrom && date <= dateTo,
  );
  const optionalIntervals = new Intervals<Date, null>(
    holidayDates.map((date) => [dayStart(date), dayEnd(date), null] as const),
  );

  const invalidLeaves: (OptionalHolidayDateLeave & {
    requestDateFrom: CalendarDate;
    requestDateTo: CalendarDate;
  })[] = [];
  for (const leave of leavesToCheck) {
    const leaveIntervals = new Intervals<Date, null>([
      [dayStart(leave.requestDateFrom), dayEnd(leave.requestDateTo), null],
    ]);
    const commonIntervals = leaveIntervals.intersection(optionalIntervals);
    if (
      roundTwo(sumIntervalSeconds(commonIntervals)) !== roundTwo(sumIntervalSeconds(leaveIntervals))
    ) {
      invalidLeaves.push(leave);
    }
  }
  if (invalidLeaves.length === 0) {
    return { invalidLeaveIds: [], invalidLeaveNames: [], message: null };
  }
  const names = invalidLeaves.map((leave) => leave.displayName);
  return {
    invalidLeaveIds: invalidLeaves.map((leave) => leave.id),
    invalidLeaveNames: names,
    message: `The following leaves are not on Optional Holidays:\n - ${names.join('\n - ')}`,
  };
}
