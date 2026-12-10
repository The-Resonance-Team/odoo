// Pure ports of the hr.attendance constraints.
// Source: odoo-old/addons/hr_attendance/models/hr_attendance.py (pinned
// 67611077d3ee)
//   _check_break_duration             :211-227
//   _check_validity_check_in_check_out:230-238
//   _check_validity                   :241-288
// Checks return Odoo's message (or null when valid) instead of raising
// ValidationError; the ORM searches are replaced by the rows they would
// return.

import { floatCompare, floatIsZero } from './float-utils';
import { timeToFloat } from './time';

export interface BreakDurationCheckValues {
  readonly breakDuration: number;
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date | null;
  /** `check_out`, a naive UTC datetime. */
  readonly checkOut: Date | null;
}

/**
 * `_check_break_duration` (:211-227): the break is non-negative, only set on
 * a closed attendance, and no longer than the attendance itself (at 4
 * digits).
 */
export function checkBreakDuration(values: BreakDurationCheckValues): string | null {
  if (floatCompare(values.breakDuration, 0, 4) < 0) {
    return 'Break duration cannot be negative.';
  }
  if (!values.checkOut && !floatIsZero(values.breakDuration, 4)) {
    return 'You can only set a break duration once the employee has checked out.';
  }
  if (values.checkIn && values.checkOut && values.breakDuration) {
    const totalHours = timeToFloat(values.checkOut.getTime() - values.checkIn.getTime());
    if (floatCompare(values.breakDuration, totalHours, 4) > 0) {
      return 'Breaks cannot be longer than the attendance time';
    }
  }
  return null;
}

export interface CheckInCheckOutValues {
  readonly checkIn: Date | null;
  readonly checkOut: Date | null;
}

/**
 * `_check_validity_check_in_check_out` (:230-238): the check-out is not
 * earlier than the check-in.
 */
export function checkValidityCheckInCheckOut(values: CheckInCheckOutValues): string | null {
  if (values.checkIn && values.checkOut && values.checkOut.getTime() < values.checkIn.getTime()) {
    return '"Check Out" time cannot be earlier than "Check In" time.';
  }
  return null;
}

/** One attendance of the employee, as the searches of `_check_validity` see it. */
export interface OtherAttendance {
  readonly id: number;
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `check_out`, a naive UTC datetime; null while open. */
  readonly checkOut: Date | null;
}

export interface ValidityCheckValues {
  readonly id: number;
  readonly employeeName: string;
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `check_out`, a naive UTC datetime; null while open. */
  readonly checkOut: Date | null;
  /**
   * The attendances of the same employee the searches would see (the
   * employee filter and the id exclusion are applied here).
   */
  readonly others: readonly OtherAttendance[];
  /** `env.context.get('skip_time_rules')`. */
  readonly skipTimeRules?: boolean;
  /** `format_datetime(env, value, dt_format=False)`; ISO by default. */
  readonly formatDateTime?: (value: Date) => string;
}

function latest(
  attendances: readonly OtherAttendance[],
  bound: { readonly value: Date; readonly strict: boolean } | null,
): OtherAttendance | null {
  let latestAttendance: OtherAttendance | null = null;
  for (const attendance of attendances) {
    if (bound) {
      const time = attendance.checkIn.getTime();
      if (bound.strict ? time >= bound.value.getTime() : time > bound.value.getTime()) {
        continue;
      }
    }
    if (!latestAttendance || attendance.checkIn.getTime() > latestAttendance.checkIn.getTime()) {
      latestAttendance = attendance;
    }
  }
  return latestAttendance;
}

function isoNaiveDateTime(value: Date): string {
  return value.toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * `_check_validity` (:241-288): one open attendance per employee and no
 * overlap with the employee's other attendances. Odoo's three ordered
 * searches are replayed over `others`; the message names the conflicting
 * check-in. Skipped with `skip_time_rules`.
 */
export function checkValidity(values: ValidityCheckValues): string | null {
  if (values.skipTimeRules) {
    return null;
  }
  const format = values.formatDateTime ?? isoNaiveDateTime;
  const others = values.others.filter((attendance) => attendance.id !== values.id);

  const lastBeforeCheckIn = latest(others, { value: values.checkIn, strict: false });
  if (
    lastBeforeCheckIn?.checkOut &&
    lastBeforeCheckIn.checkOut.getTime() > values.checkIn.getTime()
  ) {
    return `Cannot create new attendance record for ${values.employeeName}, the employee was already checked in on ${format(lastBeforeCheckIn.checkIn)}`;
  }

  if (!values.checkOut) {
    const openAttendance = latest(
      others.filter((attendance) => !attendance.checkOut),
      null,
    );
    if (openAttendance) {
      return `Cannot create new attendance record for ${values.employeeName}, the employee hasn't checked out since ${format(openAttendance.checkIn)}`;
    }
    return null;
  }

  const lastBeforeCheckOut = latest(others, { value: values.checkOut, strict: true });
  if (lastBeforeCheckOut && lastBeforeCheckOut.id !== lastBeforeCheckIn?.id) {
    return `Cannot create new attendance record for ${values.employeeName}, the employee was already checked in on ${format(lastBeforeCheckOut.checkIn)}`;
  }
  return null;
}
