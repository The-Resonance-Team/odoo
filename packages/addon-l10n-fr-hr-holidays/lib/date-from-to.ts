// Pure port of the French date_from/date_to adjustment.
// Source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py
//   _get_fr_date_from_to  :30-88
//   _compute_date_from_to :90-103 (the override)
// The base _compute_date_from_to is addon-hr-holidays computeDateFromTo; its
// result is the dateFrom/dateTo input here.

import type { HalfDayPeriod, RequestUnit } from '@odoo/addon-hr-holidays';

import {
  attendancesOnDate,
  type DayPeriod,
  type FrenchAttendance,
  isWorkPeriod,
  worksOnDate,
} from './attendance';
import { FrenchLeaveError, NO_WORK_HOURS_ERROR } from './errors';
import { type FrenchLeaveAppliesInput, l10nFrLeaveApplies } from './leave-applies';
import { utcDayOf, zonedDayHourToUtc } from './tz';

const DAY_MS = 86_400_000;

/** One leave with every ORM value `_get_fr_date_from_to` reads. */
export interface FrenchDateFromToInput {
  /** `date_from`, naive UTC. */
  readonly dateFrom: Date;
  /** `date_to`, naive UTC. */
  readonly dateTo: Date;
  /** `work_entry_type_request_unit`. */
  readonly requestUnit: RequestUnit;
  readonly requestDateFromPeriod: HalfDayPeriod | null;
  readonly requestDateToPeriod: HalfDayPeriod | null;
  /** `company.resource_calendar_id.attendance_ids | employee.resource_calendar_id.attendance_ids`. */
  readonly calendarAttendances: readonly FrenchAttendance[];
  /** `employee.resource_calendar_id.attendance_ids`. */
  readonly employeeAttendances: readonly FrenchAttendance[];
  /** `employee.tz or env.tz`, the timezone `_to_utc` reads. */
  readonly tz: string;
}

export interface FrenchDateFromTo {
  readonly dateFrom: Date;
  readonly dateTo: Date;
}

function dayPeriods(period: HalfDayPeriod | null): readonly DayPeriod[] {
  return [period === 'am' ? 'morning' : 'afternoon'];
}

function inPeriods(attendance: FrenchAttendance, periods: readonly DayPeriod[]): boolean {
  return attendance.dayPeriod != null && periods.includes(attendance.dayPeriod);
}

/**
 * The local `adjust_date_range` closure (:41-56): restamp the first day's start
 * and the last day's end on the hour bounds of the attendances of the requested
 * periods, in the employee timezone.
 */
function adjustDateRange(
  dateFrom: Date,
  dateTo: Date,
  fromPeriods: readonly DayPeriod[],
  toPeriods: readonly DayPeriod[],
  attendances: readonly FrenchAttendance[],
  tz: string,
): FrenchDateFromTo {
  const fromDay = utcDayOf(dateFrom);
  const toDay = utcDayOf(dateTo);
  const fromAttendances = attendancesOnDate(attendances, fromDay, (a) => inPeriods(a, fromPeriods));
  if (fromAttendances.length > 0) {
    const minHour = Math.min(...fromAttendances.map((attendance) => attendance.hourFrom));
    dateFrom = zonedDayHourToUtc(fromDay, minHour, tz);
  }
  const toAttendances = attendancesOnDate(attendances, toDay, (a) => inPeriods(a, toPeriods));
  if (toAttendances.length > 0) {
    const maxHour = Math.max(...toAttendances.map((attendance) => attendance.hourTo));
    dateTo = zonedDayHourToUtc(toDay, maxHour, tz);
  }
  return { dateFrom, dateTo };
}

function addDay(value: Date): Date {
  return new Date(value.getTime() + DAY_MS);
}

/**
 * `_get_fr_date_from_to` (hr_leave.py:30-88): push the end of a part-time
 * employee's leave to the end of the last company working block, so the legal
 * duration counts the days they would otherwise not work. Both bounds are naive
 * UTC datetimes. Throws when the employee calendar has no attendance, like
 * Odoo's UserError.
 */
export function getFrDateFromTo(input: FrenchDateFromToInput): FrenchDateFromTo {
  if (input.employeeAttendances.length === 0) {
    throw new FrenchLeaveError('no-work-hours', NO_WORK_HOURS_ERROR);
  }
  let { dateFrom, dateTo } = input;
  if (input.requestUnit !== 'hour') {
    const allPeriods: readonly DayPeriod[] = ['morning', 'afternoon'];
    const fromPeriods =
      input.requestUnit === 'half_day' ? dayPeriods(input.requestDateFromPeriod) : allPeriods;
    const toPeriods =
      input.requestUnit === 'half_day' ? dayPeriods(input.requestDateToPeriod) : allPeriods;
    ({ dateFrom, dateTo } = adjustDateRange(
      dateFrom,
      dateTo,
      fromPeriods,
      toPeriods,
      input.calendarAttendances,
      input.tz,
    ));
  }
  if (input.requestUnit === 'half_day' && input.requestDateToPeriod === 'am') {
    // The employee also works in the afternoon: the end is not pushed (:60-65).
    if (
      input.employeeAttendances.some(
        (attendance) => attendance.dayPeriod === 'afternoon' || attendance.dayPeriod === 'full_day',
      )
    ) {
      return { dateFrom, dateTo };
    }
  }
  let dateStart = dateFrom;
  let dateTarget = dateTo;
  const workingAttendances = input.employeeAttendances.filter(isWorkPeriod);
  // Start on the first work day of the employee (:75-79).
  while (!worksOnDate(workingAttendances, utcDayOf(dateStart), false)) {
    dateStart = addDay(dateStart);
  }
  // Postpone the end until the next day is a work day again (:81-83).
  while (!worksOnDate(workingAttendances, utcDayOf(addDay(dateTarget)), false)) {
    dateTarget = addDay(dateTarget);
  }
  if (dateStart.getTime() > dateTarget.getTime()) {
    return { dateFrom, dateTo };
  }
  return { dateFrom: dateStart, dateTo: dateTarget };
}

export interface FrenchDateFromToComputeInput
  extends FrenchDateFromToInput, FrenchLeaveAppliesInput {
  /** Context key `leave_skip_date_from_to_computation`. */
  readonly skip?: boolean;
}

export interface FrenchDateFromToResult extends FrenchDateFromTo {
  /** The value the `l10n_fr_date_to_changed` flag is set to. */
  readonly dateToChanged: boolean;
}

/**
 * The `_compute_date_from_to` override (:90-103): the base bounds are adjusted
 * only when the French rules apply, and the flag records whether the end moved.
 * Odoo leaves the flag untouched when the rules do not apply; a new record
 * defaults to false, which is what is returned here.
 */
export function computeFrenchDateFromTo(
  input: FrenchDateFromToComputeInput,
): FrenchDateFromToResult {
  if (input.skip || !l10nFrLeaveApplies(input)) {
    return { dateFrom: input.dateFrom, dateTo: input.dateTo, dateToChanged: false };
  }
  const adjusted = getFrDateFromTo(input);
  return { ...adjusted, dateToChanged: adjusted.dateTo.getTime() !== input.dateTo.getTime() };
}
