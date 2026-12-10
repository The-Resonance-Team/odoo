// Pure ports of the hr.employee hours-today compute.
// Source: odoo-old/addons/hr_attendance/models/hr_employee.py (pinned
// 67611077d3ee)
//   _compute_hours_today :240-288
// The ORM read group that selects the attendances overlapping today stays in
// the caller; the interval engine is addon-resource's.

import { Intervals } from '@odoo/addon-resource';
import { getBreakDurationWithinPeriod } from './attendance-breaks';
import { naiveLocalDateTime, utcFromLocalWallClock } from './local-datetime';

/** One attendance as the hours-today compute reads it. */
export interface TodayAttendance {
  readonly id: number;
  readonly checkIn: Date;
  readonly checkOut: Date | null;
  /** `break_duration`, in hours (recorded at check-out). */
  readonly breakDuration: number;
  /** `employee._get_version(check_in.date()).tz`. */
  readonly tz: string;
}

export interface HoursTodayValues {
  /** `fields.Datetime.now()`, a naive datetime (repo convention: UTC fields). */
  readonly now: Date;
  /** The employee timezone. */
  readonly tz: string;
  /** The attendances overlapping today, as the read-group domain selects them. */
  readonly attendances: readonly TodayAttendance[];
  readonly lastAttendanceId: number | null;
}

export interface HoursTodayResult {
  readonly todayAttendanceIds: readonly number[];
  readonly hoursToday: number;
  readonly hoursPreviouslyToday: number;
  readonly lastAttendanceWorkedHours: number;
}

/**
 * `_compute_hours_today` (:240-288): the hours worked today in the employee
 * timezone until now, breaks deducted, split between the last attendance and
 * the earlier ones.
 */
export function computeHoursToday(values: HoursTodayValues): HoursTodayResult {
  const nowWall = naiveLocalDateTime(values.now, values.tz);
  const startWall = new Date(nowWall);
  startWall.setUTCHours(0, 0, 0, 0);
  const endWall = new Date(startWall);
  endWall.setUTCDate(endWall.getUTCDate() + 1);
  const startUtc = utcFromLocalWallClock(startWall, values.tz);

  const todayInterval = new Intervals<Date, number | null>([[startUtc, values.now, null]]);
  const todayAttendanceIds: number[] = [];
  let workedHours = 0;
  let lastAttendanceWorkedHours = 0;

  for (const attendance of values.attendances) {
    todayAttendanceIds.push(attendance.id);
    const checkIn = attendance.checkIn;
    const checkOut = attendance.checkOut ?? values.now;
    const attendanceInterval = new Intervals<Date, number | null>([
      [checkIn, checkOut, attendance.id],
    ]);
    let workedMs = 0;
    for (const [start, stop] of attendanceInterval.intersection(todayInterval)) {
      workedMs += stop.getTime() - start.getTime();
    }
    // A break is recorded at check-out; an open attendance has none to
    // prorate, which the ledger records.
    const breakHours = attendance.checkOut
      ? getBreakDurationWithinPeriod({
          attendances: [
            {
              checkIn: attendance.checkIn,
              checkOut: attendance.checkOut,
              breakDuration: attendance.breakDuration,
              tz: attendance.tz,
            },
          ],
          start: startWall,
          stop: nowWall,
        })
      : 0;
    const attendanceWorkedHours = workedMs / 3_600_000 - breakHours;
    workedHours += attendanceWorkedHours;
    if (attendance.id === values.lastAttendanceId) {
      lastAttendanceWorkedHours = attendanceWorkedHours;
    }
  }

  return {
    todayAttendanceIds,
    hoursToday: workedHours,
    hoursPreviouslyToday: workedHours - lastAttendanceWorkedHours,
    lastAttendanceWorkedHours,
  };
}
