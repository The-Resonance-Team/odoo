// Pure parts of the hr_holidays_attendance hr.employee extensions.
// Source: odoo-old/addons/hr_holidays_attendance/models/hr_employee.py:11-56
// (pinned 67611077d3ee). The _read_group calls, the recordset writes and the
// base computes stay in the caller.

import { pythonRound, startOfLocalMonth } from './tz';

/** One `_read_group(..., ['worked_hours:sum'])` row, keyed by employee. */
export interface OvertimeRow {
  readonly employeeId: bigint;
  readonly workedHours: number;
}

/** One time-rule output attendance, the rows `_compute_hours_last_month` reads. */
export interface OvertimeAttendanceRow extends OvertimeRow {
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `check_out`, a naive UTC datetime. */
  readonly checkOut: Date;
}

/**
 * The period of one timezone group in `_compute_hours_last_month` (:15-22):
 * the local month start and now, both naive UTC. `now` is
 * `fields.Datetime.now()`; the end is the same instant (astimezone(UTC) of
 * now_tz is now itself).
 */
export function getHoursLastMonthBounds(
  now: Date,
  timezone: string | null,
): { readonly start: Date; readonly end: Date } {
  const timeZone = timezone || 'UTC';
  return { start: startOfLocalMonth(now, timeZone), end: now };
}

/** The employees of one `self.grouped('tz')` group and their output attendances. */
export interface HoursLastMonthGroup {
  /** `employee.tz`; Odoo's False means UTC. */
  readonly timezone: string | null;
  readonly employeeIds: readonly bigint[];
  /** The time-rule output attendances of those employees. */
  readonly attendanceRows: readonly OvertimeAttendanceRow[];
}

/**
 * `_compute_hours_last_month` (:11-37): per timezone group, the time-rule
 * output hours of the month so far (check_in < now, check_out > local month
 * start), summed per employee and rounded to two decimals; an employee with no
 * matching attendance gets 0.
 */
export function computeHoursLastMonth(
  now: Date,
  groups: readonly HoursLastMonthGroup[],
): Map<bigint, number> {
  const result = new Map<bigint, number>();
  for (const group of groups) {
    const { start, end } = getHoursLastMonthBounds(now, group.timezone);
    const byEmployee = new Map<bigint, number>();
    for (const row of group.attendanceRows) {
      if (row.checkIn < end && row.checkOut > start) {
        byEmployee.set(row.employeeId, (byEmployee.get(row.employeeId) ?? 0) + row.workedHours);
      }
    }
    for (const employeeId of group.employeeIds) {
      result.set(employeeId, pythonRound(byEmployee.get(employeeId) ?? 0, 2));
    }
  }
  return result;
}

/** One employee's attendance aggregate, the values `attendance_data` holds. */
export interface AttendanceDataEntry {
  readonly workedHours: number;
  readonly overtimeHours?: number;
}

/**
 * `get_attendance_data_by_employee` (:39-56): the time-rule output hours of
 * the period overwrite `overtime_hours`; employees without an overtime row
 * keep the base value. The base aggregate and the search period are the
 * caller's.
 */
export function mergeOvertimeHours<T extends AttendanceDataEntry>(
  attendanceData: ReadonlyMap<bigint, T>,
  overtimeRows: readonly OvertimeRow[],
): Map<bigint, T> {
  const result = new Map(attendanceData);
  for (const row of overtimeRows) {
    const entry = result.get(row.employeeId);
    // Odoo indexes attendance_data[employee.id] directly: the base aggregate
    // always has one entry per employee in self.ids.
    if (entry) {
      result.set(row.employeeId, { ...entry, overtimeHours: row.workedHours });
    }
  }
  return result;
}
