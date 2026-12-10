// Pure ports of the hr.attendance break helpers.
// Source: odoo-old/addons/hr_attendance/models/hr_attendance.py (pinned
// 67611077d3ee)
//   _get_localized_times              :691-703
//   _get_break_duration_within_period :705-731
// The employee version timezone lookup is addon-hr behavior; the caller
// resolves it. The interval engine is addon-resource's.

import { Intervals } from '@odoo/addon-resource';
import { naiveLocalDateTime } from './local-datetime';
import { timeToFloat } from './time';

export interface LocalizedTimesValues {
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `check_out`, a naive UTC datetime. */
  readonly checkOut: Date;
  /** `employee._get_version(check_in.date()).tz`. */
  readonly tz: string;
}

/**
 * `_get_localized_times` (:691-703): check-in and check-out as naive local
 * datetimes in the employee's timezone. The attendance must be closed.
 */
export function getLocalizedTimes(values: LocalizedTimesValues): readonly [Date, Date] {
  return [
    naiveLocalDateTime(values.checkIn, values.tz),
    naiveLocalDateTime(values.checkOut, values.tz),
  ];
}

/** One closed attendance with a break, as the proration reads it. */
export interface BreakAttendance {
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `check_out`, a naive UTC datetime. */
  readonly checkOut: Date;
  /** `break_duration`, in hours. */
  readonly breakDuration: number;
  /** `employee._get_version(check_in.date()).tz`. */
  readonly tz: string;
}

export interface BreakDurationWithinPeriodValues {
  readonly attendances: readonly BreakAttendance[];
  /** `start`, a naive local datetime (employee timezone). */
  readonly start: Date;
  /** `stop`, a naive local datetime. */
  readonly stop: Date;
}

/**
 * `_get_break_duration_within_period` (:705-731): the part of the breaks that
 * falls within `[start, stop]`, each break prorated to the share of its
 * attendance inside the period. Only closed attendances with a break are
 * kept (the type already carries a check-out); `Intervals(...,
 * keep_distinct=True)` is addon-resource's engine.
 */
export function getBreakDurationWithinPeriod(values: BreakDurationWithinPeriodValues): number {
  const attendances = values.attendances.filter((attendance) => attendance.breakDuration);
  if (attendances.length === 0) {
    return 0;
  }

  const attendanceIntervals = new Intervals<Date, BreakAttendance | null>(
    attendances.map((attendance) => {
      const [start, stop] = getLocalizedTimes(attendance);
      return [start, stop, attendance] as const;
    }),
    { keepDistinct: true },
  );
  const periodInterval = new Intervals<Date, BreakAttendance | null>([
    [values.start, values.stop, null],
  ]);

  let breakDuration = 0;
  for (const [start, stop, attendance] of attendanceIntervals.intersection(periodInterval)) {
    if (!attendance) {
      continue;
    }
    const attendanceDuration = timeToFloat(
      attendance.checkOut.getTime() - attendance.checkIn.getTime(),
    );
    breakDuration +=
      (timeToFloat(stop.getTime() - start.getTime()) / attendanceDuration) *
      attendance.breakDuration;
  }
  return breakDuration;
}
