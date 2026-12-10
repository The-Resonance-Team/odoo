// Pure ports of the hr.attendance computes.
// Source: odoo-old/addons/hr_attendance/models/hr_attendance.py (pinned
// 67611077d3ee)
//   _compute_day_of_date                 :115-120
//   _compute_date                        :123-129
//   _compute_color                       :131-136
//   _compute_display_name                :139-150
//   _compute_is_manager                  :154-161
//   _compute_can_edit                    :164-166
//   _compute_allowed_work_entry_type_ids :169-184
//   _get_work_entry_type_domain          :186-194
//   _compute_worked_hours                :197-208
// Recordsets, the ORM, context and translations stay in the caller: every
// function takes plain values and returns the computed value.

import type { CalendarDate } from '@odoo/addon-hr';
import { utcDayOf, weekdayOf } from '@odoo/addon-resource';
import { localDateOf } from './local-datetime';
import { pythonRound, timeToFloat } from './time';

/**
 * `_compute_day_of_date` (:115-120): the weekday of `date` as Odoo's
 * selection string ('0' Monday .. '6' Sunday); null for Odoo's False.
 */
export function computeDayOfDate(date: CalendarDate | null): string | null {
  return date ? weekdayOf(date) : null;
}

export interface DateComputeValues {
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date | null;
  /** `employee._get_tz()`; null when no employee is set. */
  readonly employeeTz: string | null;
  /** `datetime.today()`, the naive server-local fallback. */
  readonly now: Date;
}

/**
 * `_compute_date` (:123-129): the day of the check-in in the employee's
 * timezone; the precompute edge case (no employee or no check-in) falls back
 * on today. The timezone lookup is addon-hr behavior, resolved by the caller.
 */
export function computeDate(values: DateComputeValues): CalendarDate {
  if (!values.employeeTz || !values.checkIn) {
    // datetime.today(): its UTC fields are the naive value (repo convention).
    return utcDayOf(values.now);
  }
  return localDateOf(values.checkIn, values.employeeTz);
}

export interface ColorComputeValues {
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `check_out`, a naive UTC datetime. */
  readonly checkOut: Date | null;
  /** The stored `worked_hours`; null for Odoo's False. */
  readonly workedHours: number | null;
  readonly outMode: string | null;
  /** `datetime.today()`, the naive server-local value. */
  readonly now: Date;
}

const DAY_MS = 86_400_000;

/**
 * `_compute_color` (:131-136): a closed attendance is red (1) past 16 hours
 * or when technically checked out, else 0; an open one is red when its
 * check-in is older than a day, else 10.
 */
export function computeColor(values: ColorComputeValues): 0 | 1 | 10 {
  if (values.checkOut) {
    return (values.workedHours ?? 0) > 16 || values.outMode === 'technical' ? 1 : 0;
  }
  return values.checkIn.getTime() < values.now.getTime() - DAY_MS ? 1 : 10;
}

export interface DisplayNameComputeValues {
  readonly workEntryTypeDisplayCode: string | null;
  readonly workEntryTypeName: string | null;
  /** `check_out`, a naive UTC datetime. */
  readonly checkOut: Date | null;
  /** The stored `worked_hours`; null for Odoo's False. */
  readonly workedHours: number | null;
  readonly sourceStale: boolean;
}

/**
 * `_compute_display_name` (:139-150): the time type code (or name) and, once
 * checked out, the worked duration ("8h", "8h 30m"); an open attendance shows
 * "In Progress" without a time type. Stale time-rule outputs get a warning
 * prefix. The translation of "In Progress" stays the caller's.
 */
export function computeDisplayName(values: DisplayNameComputeValues): string {
  const workEntryTypeName = values.workEntryTypeDisplayCode || values.workEntryTypeName || '';
  let name: string;
  if (!values.checkOut) {
    name = workEntryTypeName || 'In Progress';
  } else {
    // Python round() is half-even, and divmod floors for negative durations.
    const totalMinutes = pythonRound((values.workedHours ?? 0) * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes - hours * 60;
    const duration = minutes ? `${hours}h ${minutes}m` : `${hours}h`;
    name = workEntryTypeName ? `${workEntryTypeName} - ${duration}` : duration;
  }
  return values.sourceStale ? `⚠ ${name}` : name;
}

export interface ManagerRights {
  /** `user.has_group('hr_attendance.group_hr_attendance_user')`. */
  readonly hasManagerGroup: boolean;
  /** `user.has_group('hr_attendance.group_hr_attendance_officer')`. */
  readonly hasOfficerGroup: boolean;
  /** `user.has_group('hr_attendance.group_hr_attendance_own')`. */
  readonly hasOwnGroup: boolean;
}

export interface ManagerComputeValues extends ManagerRights {
  readonly userId: number;
  /** `attendance_manager_id.id`; null when unset. */
  readonly attendanceManagerId: number | null;
  /** `employee_id.user_id.id`; null when the employee has no user. */
  readonly employeeUserId: number | null;
}

export interface ManagerComputeResult {
  readonly isManager: boolean;
  readonly isOwn: boolean;
}

/**
 * `_compute_is_manager` (:154-161): a manager right grants everything; an
 * officer right covers the attendances of the employee they manage; the own
 * right covers the user's own employee. Group membership is an input.
 */
export function computeIsManager(values: ManagerComputeValues): ManagerComputeResult {
  return {
    isManager:
      values.hasManagerGroup ||
      (values.hasOfficerGroup && values.attendanceManagerId === values.userId),
    isOwn: values.hasOwnGroup && values.employeeUserId === values.userId,
  };
}

/** `_compute_can_edit` (:164-166): a manager or the employee themself may edit. */
export function computeCanEdit(values: {
  readonly isManager: boolean;
  readonly isOwn: boolean;
}): boolean {
  return values.isManager || values.isOwn;
}

/** One Odoo domain leaf, `(field, operator, value)`. */
export type WorkEntryTypeDomainLeaf = readonly [
  field: string,
  operator: '=' | 'in',
  value: unknown,
];
/** An Odoo domain in its flat AND form. */
export type WorkEntryTypeDomain = readonly WorkEntryTypeDomainLeaf[];

export interface WorkEntryTypeDomainValues {
  /** Explicit `country_ids`; undefined applies Odoo's default. */
  readonly countryIds?: readonly (number | null)[] | null;
  /** `employee.company_id.country_id.id`; null when the company has no country. */
  readonly employeeCompanyCountryId?: number | null;
}

/**
 * `_get_work_entry_type_domain` (:186-194): working-time types of the given
 * countries (Odoo's False country is null here). An empty list asks for the
 * types without a country instead.
 */
export function getWorkEntryTypeDomain(
  values: WorkEntryTypeDomainValues = {},
): WorkEntryTypeDomain {
  const countryIds = values.countryIds ?? [values.employeeCompanyCountryId ?? null];
  const domain: WorkEntryTypeDomainLeaf[] = [['count_as', '=', 'working_time']];
  if (countryIds.length > 0) {
    domain.push(['country_id', 'in', countryIds]);
  } else {
    domain.push(['country_id', '=', false]);
  }
  return domain;
}

export interface AllowedWorkEntryTypeValues<T> {
  /** `employee.company_id.country_id.id`; null when the company has no country. */
  readonly countryId: number | null;
  /**
   * The `_read_group(domain, ['country_id'], ['id:recordset'])` rows keyed by
   * country id (null for Odoo's False). The read group itself is the caller's.
   */
  readonly typesByCountry: ReadonlyMap<number | null, readonly T[]>;
}

/**
 * `_compute_allowed_work_entry_type_ids` (:169-184): the types of the
 * attendance's company country, falling back on the generic (no country)
 * types.
 */
export function computeAllowedWorkEntryTypeIds<T>(
  values: AllowedWorkEntryTypeValues<T>,
): readonly T[] {
  const genericTypes = values.typesByCountry.get(null) ?? [];
  return values.typesByCountry.get(values.countryId) ?? genericTypes;
}

export interface WorkedHoursComputeValues {
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date | null;
  /** `check_out`, a naive UTC datetime. */
  readonly checkOut: Date | null;
  readonly hasEmployee: boolean;
  /** `break_duration`; Odoo's False is 0 in the subtraction. */
  readonly breakDuration: number;
}

/**
 * `_compute_worked_hours` (:197-208): check-out minus check-in in hours, minus
 * the break; null (Odoo's False) while open or without an employee. The
 * schedule is not used.
 */
export function computeWorkedHours(values: WorkedHoursComputeValues): number | null {
  if (!values.checkOut || !values.checkIn || !values.hasEmployee) {
    return null;
  }
  return timeToFloat(values.checkOut.getTime() - values.checkIn.getTime()) - values.breakDuration;
}
