// Pure port of Odoo 20 resource.calendar master-data behavior.
// Source: odoo-old/addons/resource/models/resource_calendar.py (pinned
// 67611077d3ee). Recordsets, ORM context, cache, commands and DML stay in the
// caller: these functions only decide a value or return the message Odoo would
// raise.
//
// The hour computes (_compute_full_time_required_hours, _compute_days_per_week,
// _compute_hours_per_day, _compute_hours_per_week and _verify_hours) are ported
// in this package's base slice (lib/calendar-hours.ts, docs/diff/resource-mixin.md)
// and are not duplicated here.

import { floatCompare } from './float-utils';

/**
 * One `resource.calendar.attendance` value as `_to_dict` reads it
 * (`_to_dict_fields`, resource_calendar_attendance.py:364-381).
 */
export interface AttendanceValues {
  readonly date?: Date | null;
  readonly dayofweek: string;
  readonly dayPeriod?: string | null;
  readonly durationHours: number;
  readonly hourFrom: number;
  readonly hourTo: number;
  readonly sequence?: number | null;
}

export interface CompanyCalendarAttendances {
  readonly calendarType: string;
  readonly attendances: readonly AttendanceValues[];
}

/**
 * `_get_default_attendance_ids` (resource_calendar.py:875-887): a company
 * fixed calendar's attendances are copied field by field; otherwise five
 * duration-based 8-hour days, Monday to Friday. The caller wraps the result in
 * a clear command (Odoo's `Command.clear()`).
 */
export function getDefaultAttendanceValues(
  companyCalendar?: CompanyCalendarAttendances | null,
): readonly AttendanceValues[] {
  if (
    companyCalendar &&
    companyCalendar.calendarType === 'fixed' &&
    companyCalendar.attendances.length > 0
  ) {
    return companyCalendar.attendances.map((attendance) => ({
      date: attendance.date ?? null,
      dayofweek: attendance.dayofweek,
      dayPeriod: attendance.dayPeriod ?? null,
      durationHours: attendance.durationHours,
      hourFrom: attendance.hourFrom,
      hourTo: attendance.hourTo,
      sequence: attendance.sequence ?? null,
    }));
  }
  return ['0', '1', '2', '3', '4'].map((dayofweek) => ({
    dayofweek,
    durationHours: 8,
    hourFrom: 0,
    hourTo: 0,
  }));
}

export interface AttendanceIdsComputeValues {
  /** `not calendar.id`: a new record. */
  readonly isNew: boolean;
  /** `calendar._origin.company_id != calendar.company_id`. */
  readonly companyChanged: boolean;
  readonly calendarType: string;
  readonly hasAttendances: boolean;
  /** The company's calendar, when `company_id` is set. */
  readonly companyCalendar?: CompanyCalendarAttendances | null;
}

/**
 * `_compute_attendance_ids` (resource_calendar.py:210-215): a new or
 * company-changed fixed calendar without attendance lines gets the company
 * defaults. Returns null when the compute leaves the field unchanged.
 */
export function computeAttendanceIds(
  values: AttendanceIdsComputeValues,
): readonly AttendanceValues[] | null {
  if (
    (values.isNew || values.companyChanged) &&
    values.calendarType === 'fixed' &&
    !values.hasAttendances
  ) {
    return getDefaultAttendanceValues(values.companyCalendar);
  }
  return null;
}

/** `_copy_leave_vals` values (resource_calendar_leaves.py:78-86). */
export interface GlobalLeaveValues {
  readonly name: string | null;
  readonly dateFrom: Date;
  readonly dateTo: Date;
  readonly countAs: string | null;
}

export interface GlobalLeaveComputeValues {
  /** `not calendar._origin`: a new record. */
  readonly isNew: boolean;
  /** `calendar._origin.company_id`. */
  readonly originCompanyId?: bigint | null;
  readonly companyId?: bigint | null;
  /** `company_id.resource_calendar_id.global_leave_ids`. */
  readonly companyCalendarGlobalLeaves?: readonly GlobalLeaveValues[] | null;
}

/**
 * `_compute_global_leave_ids` (resource_calendar.py:217-222): when the
 * company changed (or the record is new), global leaves are cleared and
 * replaced by copies of the company calendar's global leaves
 * (`_copy_leave_vals`, resource_calendar_leaves.py:78-86). Returns null when
 * unchanged; an empty list means the field is cleared.
 */
export function computeGlobalLeaveValues(
  values: GlobalLeaveComputeValues,
): readonly GlobalLeaveValues[] | null {
  const companyChanged =
    values.isNew || (values.originCompanyId ?? null) !== (values.companyId ?? null);
  if (!companyChanged) {
    return null;
  }
  if (values.companyId == null) {
    // :219-221: company_id.resource_calendar_id is empty, so the field is cleared.
    return [];
  }
  return (values.companyCalendarGlobalLeaves ?? []).map((leave) => ({
    name: leave.name,
    dateFrom: leave.dateFrom,
    dateTo: leave.dateTo,
    countAs: leave.countAs,
  }));
}

export interface WorkResourceRow {
  readonly calendarId: bigint | null;
}

/**
 * `_compute_work_resources_count` (resource_calendar.py:249-257): the
 * `_read_group` count of `resource.resource` rows per calendar; a calendar
 * with no resource counts 0.
 */
export function computeWorkResourcesCount(
  calendarIds: readonly bigint[],
  resources: readonly WorkResourceRow[],
): ReadonlyMap<bigint, number> {
  const counts = new Map<bigint, number>(calendarIds.map((id) => [id, 0]));
  for (const resource of resources) {
    if (resource.calendarId != null && counts.has(resource.calendarId)) {
      counts.set(resource.calendarId, (counts.get(resource.calendarId) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * `_compute_is_fulltime` (resource_calendar.py:269-272): the hours equal the
 * full-time target when compared at 3 digits of precision
 * (`float_compare`, odoo/tools/float_utils.py:216-261).
 */
export function computeIsFulltime(
  fullTimeRequiredHours: number | null,
  hoursPerWeek: number | null,
): boolean {
  return floatCompare(fullTimeRequiredHours ?? 0, hoursPerWeek ?? 0, 3) === 0;
}

/** `_compute_work_time_rate` (resource_calendar.py:274-280). */
export function computeWorkTimeRate(
  hoursPerWeek: number | null,
  fullTimeRequiredHours: number | null,
): number {
  if (fullTimeRequiredHours) {
    return (hoursPerWeek ?? 0) / fullTimeRequiredHours;
  }
  return 1.0;
}
