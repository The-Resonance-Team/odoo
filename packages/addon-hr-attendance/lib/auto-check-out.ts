// Pure ports of the auto check-out crons.
// Source: odoo-old/addons/hr_attendance/models/hr_attendance.py (pinned
// 67611077d3ee)
//   _cron_auto_check_out               :518-522
//   _cron_auto_check_out_tolerance     :524-591 (check_in_tz :534-536)
//   _cron_auto_check_out_specific_time :642-689
// The ORM searches, writes, message posts and the cron registration stay in
// the caller: open attendances, previous durations, expected hours and company
// settings are inputs, and the writes are returned as values. `_cron_auto_check_out`
// only dispatches to the two modes, so it is ported as the two functions.

import type { CalendarDate } from '@odoo/addon-hr';
import { localDateOf, naiveLocalDateTime } from './local-datetime';
import { timeToFloat } from './time';
import { wallClockToUtc } from './wall-clock';

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

/** The `out_mode` both crons write. */
export const AUTO_CHECK_OUT_MODE = 'auto_check_out';

/** One open attendance, as the auto check-out crons read it. */
export interface AutoCheckOutAttendance {
  readonly id: number;
  readonly employeeId: number;
  /** `employee_id.company_id.id`. */
  readonly companyId: number;
  /** `date`: the check-in day in the employee timezone (`_compute_date`). */
  readonly date: CalendarDate;
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `break_duration`, in hours. */
  readonly breakDuration: number;
}

/** One closed attendance of the previous-duration search. */
export interface PreviousAttendance {
  readonly employeeId: number;
  /** `date`: the check-in day in the employee timezone. */
  readonly date: CalendarDate;
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `check_out`, a naive UTC datetime; null while open. */
  readonly checkOut: Date | null;
  /** The stored `worked_hours` (break deducted). */
  readonly workedHours: number;
}

export interface AutoCheckOutToleranceValues {
  /** The open attendances the cron search returns (tolerance companies, non-flexible schedule). */
  readonly attendances: readonly AutoCheckOutAttendance[];
  /** The closed attendances the previous-duration search returns. */
  readonly previousAttendances: readonly PreviousAttendance[];
  /** `company.auto_check_out_tolerance` by company id. */
  readonly toleranceByCompany: ReadonlyMap<number, number>;
  /** `employee._get_tz(date)`; the version timezone lookup is addon-hr behavior. */
  readonly employeeTz: (employeeId: number, date: CalendarDate) => string;
  /**
   * `sum_intervals(employee._get_expected_attendances(dayStart, dayEnd))`,
   * with naive local datetimes. The schedule engine is addon-resource's.
   */
  readonly expectedWorkedHours: (employeeId: number, dayStart: Date, dayEnd: Date) => number;
  /** `fields.Datetime.now()`, a naive UTC datetime. */
  readonly now: Date;
}

/** The write a cron would do on one attendance. */
export interface AutoCheckOutWrite {
  readonly id: number;
  /** The new `check_out`, a naive UTC datetime. */
  readonly checkOut: Date;
  readonly outMode: typeof AUTO_CHECK_OUT_MODE;
}

/**
 * `_cron_auto_check_out_tolerance` (:524-591): an open attendance exceeding
 * the expected hours of its local day plus the company tolerance is checked
 * out at the moment the limit was reached, at least one second after the
 * check-in. The hours already worked that local day are deducted from the
 * expected hours; `check_in_tz` (:534-536) is `naiveLocalDateTime`.
 */
export function computeAutoCheckOutTolerance(
  values: AutoCheckOutToleranceValues,
): readonly AutoCheckOutWrite[] {
  if (values.attendances.length === 0) {
    return [];
  }

  let minCheckIn = Number.POSITIVE_INFINITY;
  for (const attendance of values.attendances) {
    minCheckIn = Math.min(minCheckIn, attendance.checkIn.getTime());
  }
  // min(check_in).replace(hour=0, minute=0, second=0): the microsecond stays.
  const minDate = new Date(minCheckIn);
  minDate.setUTCHours(0, 0, 0, minDate.getUTCMilliseconds());

  const employeeIds = new Set(values.attendances.map((attendance) => attendance.employeeId));
  const previousDurations = new Map<number, Map<CalendarDate, number>>();
  for (const previous of values.previousAttendances) {
    if (!employeeIds.has(previous.employeeId) || !previous.checkOut) {
      continue;
    }
    if (previous.checkIn.getTime() <= minDate.getTime()) {
      continue;
    }
    const tz = values.employeeTz(previous.employeeId, previous.date);
    const day = localDateOf(previous.checkIn, tz);
    let durations = previousDurations.get(previous.employeeId);
    if (!durations) {
      durations = new Map();
      previousDurations.set(previous.employeeId, durations);
    }
    durations.set(day, (durations.get(day) ?? 0) + previous.workedHours);
  }

  const writes: AutoCheckOutWrite[] = [];
  for (const attendance of values.attendances) {
    const tz = values.employeeTz(attendance.employeeId, attendance.date);
    const checkInLocal = naiveLocalDateTime(attendance.checkIn, tz);
    // (now.astimezone(tz) - check_in.astimezone(tz)) is real elapsed time.
    const currentDuration = timeToFloat(values.now.getTime() - attendance.checkIn.getTime());
    const previousDuration =
      previousDurations.get(attendance.employeeId)?.get(localDateOf(attendance.checkIn, tz)) ?? 0;

    const dayStart = new Date(checkInLocal);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart.getTime() + DAY_MS);
    const expectedHours = values.expectedWorkedHours(attendance.employeeId, dayStart, dayEnd);
    const tolerance = values.toleranceByCompany.get(attendance.companyId) ?? 0;

    if (currentDuration + previousDuration - tolerance <= expectedHours) {
      continue;
    }

    const endOfDay = new Date(checkInLocal);
    endOfDay.setUTCHours(23, 59, 59, 0);
    const checkOutAtEndOfDay = wallClockToUtc(endOfDay, tz);
    const workedHours =
      timeToFloat(checkOutAtEndOfDay.getTime() - attendance.checkIn.getTime()) -
      attendance.breakDuration;
    const excessHours = workedHours - (expectedHours + tolerance - previousDuration);
    const adjusted = new Date(checkOutAtEndOfDay.getTime() - excessHours * HOUR_MS);
    const notBefore = new Date(attendance.checkIn.getTime() + 1000);
    writes.push({
      id: attendance.id,
      checkOut: adjusted.getTime() > notBefore.getTime() ? adjusted : notBefore,
      outMode: AUTO_CHECK_OUT_MODE,
    });
  }
  return writes;
}

export interface SpecificTimeCheckOutValues {
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `employee._get_tz()`. */
  readonly employeeTz: string;
  /** `company.auto_check_out_specific_time`, in hours. */
  readonly specificTime: number;
  /** `fields.Datetime.now()`, a naive UTC datetime. */
  readonly now: Date;
}

/**
 * `float_to_time` (odoo/tools/date_utils.py:77-90): hours as a time of day.
 * Only the hour and minute are read by the specific-time cron (:661-662).
 */
function floatToTime(hours: number): { hour: number; minute: number } {
  const integral = Math.trunc(hours);
  const fractional = hours - integral;
  let hour = integral;
  let minute = Math.round(60 * fractional);
  if (minute === 60) {
    hour += 1;
    minute = 0;
  }
  if (hour === 24 && minute === 0) {
    return { hour: 23, minute: 59 }; // time.max
  }
  return { hour, minute };
}

function timeOfDay(value: Date): number {
  return (
    ((value.getUTCHours() * 60 + value.getUTCMinutes()) * 60 + value.getUTCSeconds()) * 1000 +
    value.getUTCMilliseconds()
  );
}

/**
 * `_cron_auto_check_out_specific_time` (:642-689): the check-out is the
 * first occurrence of the company hour in the employee timezone after the
 * check-in, once it is past (at least one second after the check-in); null
 * while it is not reached yet.
 */
export function computeAutoCheckOutSpecificTime(values: SpecificTimeCheckOutValues): Date | null {
  const { hour, minute } = floatToTime(values.specificTime);
  const checkInLocal = naiveLocalDateTime(values.checkIn, values.employeeTz);
  const cutoff = new Date(checkInLocal);
  cutoff.setUTCHours(hour, minute, 0, 0);
  if (timeOfDay(checkInLocal) >= timeOfDay(cutoff)) {
    // relativedelta(days=1) keeps the wall-clock time across a DST change.
    cutoff.setUTCDate(cutoff.getUTCDate() + 1);
  }
  const nextCutoff = wallClockToUtc(cutoff, values.employeeTz);
  if (values.now.getTime() < nextCutoff.getTime()) {
    return null;
  }
  const notBefore = new Date(values.checkIn.getTime() + 1000);
  return nextCutoff.getTime() > notBefore.getTime() ? nextCutoff : notBefore;
}
