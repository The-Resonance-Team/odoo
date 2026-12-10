// Pure ports of the hr.leave duration computes.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _get_durations    :903-1131
//   _compute_duration :1133-1142
// The work-time data the method reads from resource.calendar and the ORM is
// an input here (see LeaveDurationInput); the decision tree below is Odoo's.

import { calendarDaysBetween } from '@odoo/addon-resource';

import { calendarDaysDuration } from './duration-calendar';
import { flexibleDuration } from './duration-flexible';
import { clockHours, plansHoursOnTheClock } from './duration-shared';
import { HOURS_PER_DAY, type Duration, type LeaveDurationInput } from './duration-types';
import { floatCompare, floatRoundTo } from './float-utils';

/**
 * `_get_durations` (hr_leave.py:903-1131) for one recordset: `{leave id:
 * (number_of_days, number_of_hours)}`, `(0, 0)` for requests without dates.
 * The calendar and employee values are precomputed per leave (the ORM batch
 * maps of the source); every branch and rounding is Odoo's.
 */
export function getLeaveDurations(
  leaves: readonly LeaveDurationInput[],
): ReadonlyMap<bigint, Duration> {
  const result = new Map<bigint, Duration>();
  for (const leave of leaves) {
    const { dateFrom, dateTo } = leave;
    if (!dateFrom || !dateTo || (!leave.hasCalendar && leave.employeeId === null)) {
      result.set(leave.id, { days: 0, hours: 0 });
      continue;
    }
    let days: number;
    let hours: number;
    let isCalendarDays = false;
    if (leave.employeeId === null) {
      // Without an employee the calendar alone counts the hours (:984-989).
      hours = leave.workHoursCount ?? 0;
      days = hours / ((leave.todayHours ?? 0) || HOURS_PER_DAY);
    } else if (leave.countDaysAs === 'calendar') {
      isCalendarDays = true;
      const { requestDateFrom, requestDateTo } = leave;
      ({ days, hours } =
        requestDateFrom && requestDateTo
          ? calendarDaysDuration({ ...leave, dateFrom, dateTo, requestDateFrom, requestDateTo })
          : { days: 0, hours: 0 });
    } else if (
      leave.calendarIsFullyFlexible ||
      (leave.calendarIsFlexible && leave.requestDateTo === leave.requestDateFrom)
    ) {
      const { requestDateFrom, requestDateTo } = leave;
      ({ days, hours } =
        requestDateFrom && requestDateTo
          ? flexibleDuration({ ...leave, dateFrom, dateTo, requestDateFrom, requestDateTo })
          : { days: 0, hours: 0 });
    } else {
      ({ days, hours } = workedDuration(leave, dateFrom, dateTo));
    }
    if (!isCalendarDays) {
      if (leave.requestUnit === 'day' && (leave.checkWorkEntryType ?? true)) {
        if ((leave.isTimeRuleTrimmed || leave.hasSourceLeave) && hours > 0) {
          // Rule-split leaves report the actual fraction of a day.
          const calendarHours = leave.hasCalendar ? leave.calendarHoursPerDay : null;
          const employeeHours =
            leave.employeeId !== null ? (leave.employeeCalendarHoursPerDay ?? 0) : HOURS_PER_DAY;
          days = hours / (calendarHours || employeeHours || HOURS_PER_DAY);
        } else {
          days = Math.ceil(days);
        }
      } else if (leave.requestUnit === 'half_day') {
        days = floatRoundTo(days, 0.5);
      }
    }
    if (plansHoursOnTheClock(leave, hours)) {
      hours = clockHours(dateFrom, dateTo);
    }
    result.set(leave.id, { days, hours });
  }
  return result;
}

/**
 * The schedule-based branches of `_get_durations` (:1098-1120): requests by
 * day count their working days, working time outside the schedule still counts
 * its days, other units use the worked days and hours.
 */
function workedDuration(leave: LeaveDurationInput, dateFrom: Date, dateTo: Date): Duration {
  let days: number;
  let hours: number;
  if (leave.requestUnit === 'day' && (leave.checkWorkEntryType ?? true)) {
    days = leave.workTimePerDay.length;
    hours = leave.workTimePerDay.reduce((total, [, dayHours]) => total + dayHours, 0);
    if (hours === 0 && days === 0 && leave.countAs === 'working_time') {
      // Outside the schedule working time is still valid, count the days.
      const { requestDateFrom, requestDateTo } = leave;
      if (requestDateFrom && requestDateTo) {
        days = calendarDaysBetween(requestDateFrom, requestDateTo) + 1;
      }
      const hoursPerDay = leave.hasCalendar
        ? leave.calendarHoursPerDay
        : (leave.employeeCalendarHoursPerDay ?? 0);
      hours = days * (hoursPerDay || HOURS_PER_DAY);
    }
  } else {
    days = leave.workDaysData.days;
    hours = leave.workDaysData.hours;
    if (hours === 0 && days === 0 && leave.countAs === 'working_time') {
      // An end on the last microsecond of a day is that day's end.
      hours = clockHours(dateFrom, dateTo);
    }
  }
  return { days, hours };
}

export interface DurationComputeInput {
  /** Current `number_of_days` / `number_of_hours` and the computed pair. */
  readonly numberOfDays: number;
  readonly numberOfHours: number;
  /** The computed pair; (0, 0) when the leave has none (Odoo's dict default). */
  readonly duration?: Duration;
}

/**
 * `_compute_duration` (hr_leave.py:1133-1142): each field is written only when
 * it differs from the computed value at two decimals.
 */
export function computeLeaveDuration(input: DurationComputeInput): Duration {
  const duration = input.duration ?? { days: 0, hours: 0 };
  return {
    days:
      floatCompare(input.numberOfDays, duration.days, 2) !== 0 ? duration.days : input.numberOfDays,
    hours:
      floatCompare(input.numberOfHours, duration.hours, 2) !== 0
        ? duration.hours
        : input.numberOfHours,
  };
}
