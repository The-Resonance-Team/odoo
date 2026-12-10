// Pure ports of the hr.employee attendance-state computes.
// Source: odoo-old/addons/hr_attendance/models/hr_employee.py (pinned
// 67611077d3ee)
//   _compute_attendance_manager   :158-167
//   _compute_display_attendances  :182-197
//   _compute_total_overtime       :198-210
//   _compute_hours_last_month     :212-238
//   _compute_last_attendance_id   :290-297
//   _compute_attendance_state     :299-303
//   _compute_presence_state       :424-443
//   _compute_presence_icon        :445-451
// The ORM (recordsets, reads, searches, rights lookups) stays in the caller:
// every function takes plain values and returns the computed value.

import { naiveLocalDateTime, utcFromLocalWallClock } from './local-datetime';
import { pythonRound } from './time';

export interface AttendanceManagerValues {
  /** `employee.parent_id.user_id`, the manager the parent points to now. */
  readonly parentUserId: number | null;
  /** `employee._origin.parent_id.user_id`, the stored manager before the write. */
  readonly originParentUserId: number | null;
  /** The stored `attendance_manager_id`. */
  readonly attendanceManagerId: number | null;
}

/**
 * `_compute_attendance_manager` (:158-167): follow the parent's user while the
 * stored manager still is the old parent's user; an unset manager stays unset.
 */
export function computeAttendanceManager(values: AttendanceManagerValues): number | null {
  if (
    values.parentUserId &&
    values.attendanceManagerId &&
    values.attendanceManagerId === values.originParentUserId
  ) {
    return values.parentUserId;
  }
  if (!values.attendanceManagerId) {
    return null;
  }
  return values.attendanceManagerId;
}

export interface DisplayAttendancesValues {
  readonly hasCurrentUser: boolean;
  readonly hasAttendanceUserGroup: boolean;
  readonly isAttendanceOfficer: boolean;
  readonly attendanceManagerId: number | null;
  readonly currentUserId: number | null;
  readonly hasAttendanceOwnReaderGroup: boolean;
  readonly isUsersEmployee: boolean;
}

/**
 * `_compute_display_attendances` (:182-197): managers, officers that manage the
 * employee and the user's own employees with the own-reader right see them.
 */
export function computeDisplayAttendances(values: DisplayAttendancesValues): boolean {
  if (!values.hasCurrentUser) {
    return false;
  }
  const isApprover =
    values.isAttendanceOfficer &&
    values.attendanceManagerId !== null &&
    values.attendanceManagerId === values.currentUserId;
  const isUsersEmployee = values.hasAttendanceOwnReaderGroup && values.isUsersEmployee;
  return values.hasAttendanceUserGroup || isApprover || isUsersEmployee;
}

/** One attendance as the overtime total reads it. */
export interface OvertimeAttendance {
  readonly timeRuleId: number | null;
  readonly state: string;
  readonly workedHours: number | null;
}

/**
 * `_compute_total_overtime` (:198-210): the validated time-rule hours, 0 for an
 * employee without any.
 */
export function computeTotalOvertime(attendances: readonly OvertimeAttendance[]): number {
  let total = 0;
  for (const attendance of attendances) {
    if (attendance.timeRuleId !== null && attendance.state === 'validated') {
      total += attendance.workedHours ?? 0;
    }
  }
  return total;
}

/** One attendance as the current-month compute reads it. */
export interface MonthAttendance {
  readonly checkIn: Date;
  readonly checkOut: Date | null;
  readonly workedHours: number | null;
  readonly timeRuleId: number | null;
}

export interface HoursLastMonthValues {
  /** `fields.Datetime.now()`, a naive datetime (repo convention: UTC fields). */
  readonly now: Date;
  /** The employee timezone. */
  readonly tz: string;
  readonly attendances: readonly MonthAttendance[];
}

export interface HoursLastMonthResult {
  readonly hoursLastMonth: number;
  readonly hoursLastMonthDisplay: string;
  readonly hoursLastMonthOvertime: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Python's round(value, 2) for the monthly totals. */
function round2(value: number): number {
  return pythonRound(value * 100) / 100;
}

/**
 * Python's `'%(hours)g'` for the display: 6 significant digits with trailing
 * zeros removed. Monthly hour totals are far from the scientific range, so
 * the fixed notation is exact enough; the ledger records the limit.
 */
function formatG(value: number): string {
  if (value === 0) {
    return '0';
  }
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  const decimals = Math.max(0, 5 - exponent);
  const fixed = value.toFixed(decimals);
  const trimmed = fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed;
  return trimmed;
}

/**
 * `_compute_hours_last_month` (:212-238): the hours of the **current** month
 * (the field names are historical) in the employee timezone, split between the
 * attendances not produced by a time rule and the overtime ones.
 */
export function computeHoursLastMonth(values: HoursLastMonthValues): HoursLastMonthResult {
  const nowTz = naiveLocalDateTime(values.now, values.tz);
  const startWall = new Date(nowTz);
  startWall.setUTCDate(1);
  startWall.setUTCHours(0, 0, 0, 0);
  const endWall = new Date(
    Date.UTC(nowTz.getUTCFullYear(), nowTz.getUTCMonth() + 1, 0, 23, 59, 59, 999),
  );
  const startNaive = utcFromLocalWallClock(startWall, values.tz);
  const endNaive = utcFromLocalWallClock(endWall, values.tz);

  let hours = 0;
  let overtimeHours = 0;
  for (const attendance of values.attendances) {
    if (attendance.checkIn < startNaive || !attendance.checkOut || attendance.checkOut > endNaive) {
      continue;
    }
    if (attendance.timeRuleId === null) {
      hours += attendance.workedHours ?? 0;
    } else {
      overtimeHours += attendance.workedHours ?? 0;
    }
  }
  const hoursLastMonth = round2(hours);
  return {
    hoursLastMonth,
    hoursLastMonthDisplay: formatG(hoursLastMonth) + ' h in ' + MONTHS[nowTz.getUTCMonth()],
    hoursLastMonthOvertime: round2(overtimeHours),
  };
}

/** One attendance as the last-attendance search reads it. */
export interface LastAttendanceCandidate {
  readonly id: number;
  readonly checkIn: Date;
}

/**
 * `_compute_last_attendance_id` (:290-297): the latest attendance checked in
 * at or before `now`. Odoo gets it from an ordered search, so an equal
 * check-in tie is not defined; this port keeps the first in input order and
 * the ledger marks the tie unknown.
 */
export function computeLastAttendanceId(
  attendances: readonly LastAttendanceCandidate[],
  now: Date,
): number | null {
  let best: LastAttendanceCandidate | null = null;
  for (const attendance of attendances) {
    if (attendance.checkIn > now) {
      continue;
    }
    if (!best || attendance.checkIn > best.checkIn) {
      best = attendance;
    }
  }
  return best ? best.id : null;
}

/**
 * `_compute_attendance_state` (:299-303): checked in while the last attendance
 * has no check-out.
 */
export function computeAttendanceState(
  lastAttendance: { readonly checkOut: Date | null } | null,
): 'checked_in' | 'checked_out' {
  return lastAttendance && !lastAttendance.checkOut ? 'checked_in' : 'checked_out';
}

export interface AttendancePresenceStateValues {
  /** `hr_presence_state` after the hr_presence compute. */
  readonly basePresenceState: string;
  readonly attendanceState: 'checked_in' | 'checked_out';
  /** `employee in employee._get_employee_working_now()`. */
  readonly workingNow: boolean;
  /** `employee.is_in_contract`. */
  readonly isInContract: boolean;
}

/**
 * `_compute_presence_state` (:424-443): attendance overrides the presence after
 * the login. Checked in is present; checked out during working hours inside a
 * contract turns `out_of_working_hour` into absent. An already-present state
 * is left untouched (Odoo filters those out before the loop).
 */
export function computeAttendancePresenceState(values: AttendancePresenceStateValues): string {
  if (values.basePresenceState === 'present') {
    return values.basePresenceState;
  }
  if (values.attendanceState === 'checked_in') {
    return 'present';
  }
  if (
    values.attendanceState === 'checked_out' &&
    values.basePresenceState === 'out_of_working_hour' &&
    values.workingNow &&
    values.isInContract
  ) {
    return 'absent';
  }
  return values.basePresenceState;
}

/**
 * `_compute_presence_icon` (:445-451): every employee gets an icon when the
 * company controls presence by attendances, and every user otherwise.
 */
export function computePresenceIcon(values: {
  readonly companyControlsAttendance: boolean;
  readonly hasUser: boolean;
}): boolean {
  return values.companyControlsAttendance || values.hasUser;
}
