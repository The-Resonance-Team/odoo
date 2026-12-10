// Pure port of hr.leave's date_from/date_to computation.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _compute_date_from_to :727-801
//   _get_hour_from_to     :2862-2896
// _to_utc (:2850-2860) is zonedDayHourToUtc in tz.ts. The time-rule branches
// (source_leave_id, trimmed sources, skip context) are not ported: time rules
// are out of scope for this slice.

import type { CalendarDate } from '@odoo/addon-resource';

import type { RequestUnit } from './allowed-durations';
import type { HalfDayPeriod } from './request-position';
import { zonedDayHourToUtc } from './tz';

/** Odoo's `HOURS_PER_DAY` (resource/models/utils.py:8). */
const HOURS_PER_DAY = 8;

/** `'morning'` / `'afternoon'`, the half-day names of `_get_hours_for_date`. */
export type DayPeriod = 'morning' | 'afternoon';

export interface HourSourceInput {
  readonly requestUnit: RequestUnit;
  /** `work_entry_type_id.count_as`. */
  readonly countAs: string;
  readonly requestHourFrom: number;
  readonly requestHourTo: number;
  /** An employee is set (the single-day planned-hours branch needs one). */
  readonly hasEmployee: boolean;
  /**
   * `employee._get_hours_for_date(day, dayPeriod, countNonWorkingDays)`: the
   * schedule bounds of the day as float hours. With no employee Odoo falls
   * back on the company schedule, which the caller resolves.
   */
  readonly getHoursForDate: (
    day: CalendarDate,
    dayPeriod: DayPeriod | null,
    countNonWorkingDays: boolean,
  ) => readonly [number, number];
  /** `calendar.get_work_hours_count(day, compute_leaves=False)`. */
  readonly getPlannedHours?: (day: CalendarDate) => number;
  /** `calendar.hours_per_day`. */
  readonly hoursPerDay?: number | null;
}

export interface HourFromToInput extends HourSourceInput {
  readonly requestDateFrom: CalendarDate;
  readonly requestDateTo: CalendarDate;
  readonly dayPeriod?: DayPeriod | null;
  readonly countNonWorkingDays?: boolean;
}

/**
 * `_get_hour_from_to` (hr_leave.py:2862-2896): the local hours the request
 * starts and ends at. Working time types in hours keep their explicit hours,
 * or last the planned hours of a single day from its start.
 */
export function getHourFromTo(input: HourFromToInput): readonly [number, number] {
  const workingTimeInHours = input.requestUnit === 'hour' && input.countAs === 'working_time';
  if (workingTimeInHours && input.requestHourTo > input.requestHourFrom) {
    return [input.requestHourFrom, input.requestHourTo];
  }
  const [hourFrom] = input.getHoursForDate(
    input.requestDateFrom,
    input.dayPeriod ?? null,
    input.countNonWorkingDays ?? false,
  );
  let [, hourTo] = input.getHoursForDate(
    input.requestDateTo,
    input.dayPeriod ?? null,
    input.countNonWorkingDays ?? false,
  );
  if (workingTimeInHours && hourTo - hourFrom >= 24) {
    const halfDay = HOURS_PER_DAY / 2;
    return [12 - halfDay, 12 + halfDay];
  }
  if (
    workingTimeInHours &&
    input.hasEmployee &&
    input.requestDateFrom === input.requestDateTo &&
    !input.dayPeriod
  ) {
    // A day of work lasts its planned hours from its start.
    const plannedHours = input.getPlannedHours?.(input.requestDateFrom) ?? 0;
    hourTo = Math.min(hourFrom + (plannedHours || input.hoursPerDay || HOURS_PER_DAY), 24);
  }
  return [hourFrom, hourTo];
}

export interface DateFromToInput extends HourSourceInput {
  readonly requestDateFrom: CalendarDate | null;
  readonly requestDateTo: CalendarDate | null;
  readonly requestDateFromPeriod: HalfDayPeriod | null;
  readonly requestDateToPeriod: HalfDayPeriod | null;
  /** Employee timezone when an employee is set, else the leave/reader timezone (:2859). */
  readonly tz: string;
  /** `work_entry_type_id.count_days_as == 'calendar'`. */
  readonly countDaysAsCalendar?: boolean;
}

export interface DateFromTo {
  readonly dateFrom: Date | null;
  readonly dateTo: Date | null;
}

const PERIOD_MAP: Record<HalfDayPeriod, DayPeriod> = { am: 'morning', pm: 'afternoon' };

/**
 * `_compute_date_from_to` (hr_leave.py:727-801) for ordinary requests: the
 * request days and periods become naive UTC bounds in the employee timezone.
 * Odoo's separate empty-date guards after the first one (:769-776) are
 * unreachable; without request dates both bounds are empty.
 */
export function computeDateFromTo(input: DateFromToInput): DateFromTo {
  const { requestDateFrom, requestDateTo } = input;
  if (!requestDateFrom || !requestDateTo) {
    return { dateFrom: null, dateTo: null };
  }
  const countNonWorkingDays = input.countDaysAsCalendar ?? false;
  let hourFrom: number;
  let hourTo: number;
  if (input.requestUnit === 'hour') {
    hourFrom = input.requestHourFrom;
    hourTo = input.requestHourTo;
    if (!hourFrom && !hourTo) {
      // Both unset: the hours were never initialized, use the schedule's.
      [hourFrom, hourTo] = getHourFromTo({
        ...input,
        requestDateFrom,
        requestDateTo,
        dayPeriod: null,
        countNonWorkingDays,
      });
    }
  } else if (input.requestUnit === 'half_day') {
    const fromPeriod = input.requestDateFromPeriod ? PERIOD_MAP[input.requestDateFromPeriod] : null;
    const toPeriod = input.requestDateToPeriod ? PERIOD_MAP[input.requestDateToPeriod] : null;
    if (requestDateFrom === requestDateTo) {
      const dayPeriod = fromPeriod === toPeriod ? fromPeriod : null;
      [hourFrom, hourTo] = getHourFromTo({
        ...input,
        requestDateFrom,
        requestDateTo,
        dayPeriod,
        countNonWorkingDays,
      });
    } else {
      [hourFrom] = getHourFromTo({
        ...input,
        requestDateFrom,
        requestDateTo: requestDateFrom,
        dayPeriod: fromPeriod,
        countNonWorkingDays,
      });
      [, hourTo] = getHourFromTo({
        ...input,
        requestDateFrom: requestDateTo,
        requestDateTo,
        dayPeriod: toPeriod,
        countNonWorkingDays,
      });
    }
  } else {
    [hourFrom, hourTo] = getHourFromTo({
      ...input,
      requestDateFrom,
      requestDateTo,
      dayPeriod: null,
      countNonWorkingDays,
    });
  }
  return {
    dateFrom: zonedDayHourToUtc(requestDateFrom, hourFrom, input.tz),
    dateTo: zonedDayHourToUtc(requestDateTo, hourTo, input.tz),
  };
}
