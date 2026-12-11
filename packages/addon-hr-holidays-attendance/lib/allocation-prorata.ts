// Pure part of the hr_holidays_attendance hr.leave.allocation extension.
// Source: odoo-old/addons/hr_holidays_attendance/models/hr_leave_allocation.py:13-40
// (pinned 67611077d3ee). ensure_one, the search and the base prorata stay in
// the caller; the attendance intervals are the validated attendances of the
// employee overlapping the period.

import { Intervals, utcStartOfDay } from '@odoo/addon-resource';
import type { CalendarDate } from '@odoo/addon-resource';

import { WORKED_HOURS_FREQUENCY } from './accrual-level-worked-hours';

/** One validated attendance: `check_in` and `check_out`, naive UTC. */
export interface ValidatedAttendance {
  readonly checkIn: Date;
  readonly checkOut: Date;
}

export interface WorkEntryProrataValues {
  readonly frequency: string;
  /** `start_date`, a calendar day. */
  readonly startDate: CalendarDate;
  /** `end_date`, a calendar day (exclusive at midnight, as Odoo combines it). */
  readonly endDate: CalendarDate;
  readonly attendances: readonly ValidatedAttendance[];
  /** The value the base `_get_accrual_plan_level_work_entry_prorata` produced. */
  readonly baseProrata: number;
}

/**
 * `_get_accrual_plan_level_work_entry_prorata` (:13-40): for worked-hours
 * levels, the hours of the united attendance spans clipped to
 * [start_date 00:00, end_date 00:00); breaks are not deducted. Other
 * frequencies keep the base value.
 */
export function computeWorkEntryProrata(values: WorkEntryProrataValues): number {
  if (values.frequency !== WORKED_HOURS_FREQUENCY) {
    return values.baseProrata;
  }
  const start = utcStartOfDay(values.startDate);
  const end = utcStartOfDay(values.endDate);
  const attendanceIntervals = new Intervals<Date, null>(
    values.attendances.map(
      (attendance) => [attendance.checkIn, attendance.checkOut, null] as const,
    ),
  );
  const period = new Intervals<Date, null>([[start, end, null]]);
  let hours = 0;
  for (const [intervalStart, intervalStop] of attendanceIntervals.intersection(period)) {
    hours += (intervalStop.getTime() - intervalStart.getTime()) / 3_600_000;
  }
  return hours;
}
