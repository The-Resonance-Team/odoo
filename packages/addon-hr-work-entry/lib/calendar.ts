// Pure port of Odoo 20 resource.calendar, resource.calendar.attendance and
// resource.calendar.leaves work entry extensions.
// Sources (pinned 67611077d3ee):
//   odoo-old/addons/hr_work_entry/models/resource_calendar.py
//   odoo-old/addons/hr_work_entry/models/resource_calendar_attendance.py
//   odoo-old/addons/hr_work_entry/models/resource_calendar_leaves.py
// Recordsets, searches, `_read_group` and translations stay in the caller.

import { Intervals, type CalendarDate } from '@odoo/addon-resource';

/** `count_as` selection values. */
export type CountAs = 'working_time' | 'absence';

/** `hr.work.entry.type` row, reduced to the fields the extensions read. */
export interface WorkEntryTypeRef {
  readonly id: bigint;
  readonly code?: string;
  readonly countryId?: bigint | null;
  readonly displayCode?: string | null;
  readonly displayName?: string;
  readonly countAs?: CountAs;
  readonly color?: number | null;
}

export interface CalendarAttendance {
  readonly hourFrom: number;
  readonly hourTo: number;
  readonly durationHours: number;
  readonly durationBased?: boolean;
  readonly workEntryType?: WorkEntryTypeRef | null;
}

/**
 * `_get_reference_hours_per_day` (resource_calendar.py:23-36): attendances that
 * count as absence are left out of `hours_per_day`, but the theoretical day
 * of such a day is the whole span the calendar defines for it. The average day
 * stays a minimum. Without an absence the super value is returned unchanged.
 */
export function getReferenceHoursPerDay(
  hoursPerDay: number,
  dayAttendances: readonly CalendarAttendance[],
): number {
  const hasAbsence = dayAttendances.some(
    (attendance) => attendance.workEntryType?.countAs === 'absence',
  );
  if (!hasAbsence) {
    return hoursPerDay;
  }
  const span = dayAttendances.reduce((total, attendance) => total + attendance.durationHours, 0);
  return Math.max(hoursPerDay, span);
}

/** One attendance interval with the attendance that produced it. */
export type AttendanceInterval = readonly [start: Date, stop: Date, attendance: CalendarAttendance];

/**
 * `_work_intervals_batch` (resource_calendar.py:38-68): when
 * `computeLeaves` is set, the attendance intervals whose work entry type
 * counts as absence are removed from the work intervals, like leaves. The
 * super work intervals and attendance intervals are plain interval sets; the
 * caller does the resource bookkeeping.
 */
export function removeAbsenceIntervals(
  workIntervals: Intervals<Date, unknown>,
  absenceAttendanceIntervals: Intervals<Date, CalendarAttendance>,
  computeLeaves: boolean,
): Intervals<Date, unknown> {
  if (!computeLeaves) {
    return workIntervals;
  }
  return workIntervals.difference(absenceAttendanceIntervals);
}

export interface AttendanceAllowedWorkEntryTypeValues {
  /** `attendance.calendar_id.company_id.country_id.id`. */
  readonly companyCountryId: bigint | null;
  /** The types grouped by `country_id` (null: generic, no country). */
  readonly typesByCountry: ReadonlyMap<bigint | null, readonly bigint[]>;
}

/**
 * `_compute_allowed_work_entry_type_ids` (resource_calendar_attendance.py:21-31):
 * the types of the company country, else the generic ones (a country without
 * types, or no country). The `_read_group` rows are an input.
 */
export function computeAttendanceAllowedWorkEntryTypeIds(
  values: AttendanceAllowedWorkEntryTypeValues,
): bigint[] {
  const genericTypes = values.typesByCountry.get(null) ?? [];
  const countryTypes =
    values.companyCountryId == null
      ? undefined
      : values.typesByCountry.get(values.companyCountryId);
  return [...(countryTypes ?? genericTypes)];
}

export interface AttendanceDisplayNameValues {
  readonly workEntryType?: WorkEntryTypeRef | null;
  readonly durationHours: number;
  readonly durationBased?: boolean;
  readonly hourFrom: number;
  readonly hourTo: number;
  /** `super().display_name`, the default name of an attendance without a type. */
  readonly defaultDisplayName: string;
  /** `format_time(env, float_to_time(hour), time_format='short')`. */
  readonly formatHour: (hour: number) => string;
}

/**
 * `format_duration` (odoo/tools/misc.py:1627-1638): `HH:MM`, minutes rounded
 * half to even, a 60-minute carry, `-` for negative values.
 */
export function formatDuration(value: number): string {
  const totalMinutes = Math.abs(value) * 60;
  let hours = Math.floor(totalMinutes / 60);
  let minutes = roundHalfEven(totalMinutes % 60);
  if (minutes === 60) {
    minutes = 0;
    hours += 1;
  }
  const formatted = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  return value < 0 ? `-${formatted}` : formatted;
}

/** Python's `round` on a float: half to even. */
function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) {
    return floor + 1;
  }
  if (fraction < 0.5) {
    return floor;
  }
  return floor % 2 === 0 ? floor : floor + 1;
}

/**
 * `_compute_display_name` (resource_calendar_attendance.py:33-53): a typed
 * attendance shows its type code (or name) with the duration, or the hour
 * range when not duration based; an untyped one keeps the default name.
 */
export function computeAttendanceDisplayName(values: AttendanceDisplayNameValues): string {
  if (!values.workEntryType) {
    return values.defaultDisplayName;
  }
  const duration = formatDuration(values.durationHours);
  const workEntry = values.workEntryType.displayCode || (values.workEntryType.displayName ?? '');
  if (values.durationBased) {
    return `${duration} hours ${workEntry}`;
  }
  return `${values.formatHour(values.hourFrom)} - ${values.formatHour(values.hourTo)} (${duration}) ${workEntry}`;
}

export interface CheckAttendanceWorkEntryTypeValues {
  /** `calendar.company_id` is set. */
  readonly calendarHasCompany: boolean;
  /** `calendar.country_id.id`. */
  readonly calendarCountryId: bigint | null;
  /** `attendances.work_entry_type_id.country_id`, one group per calendar. */
  readonly workEntryTypeCountryIds: readonly (bigint | null)[];
}

/**
 * `_check_work_entry_type_id` (resource_calendar_attendance.py:58-67): a
 * company-less schedule cannot carry a country on its types, and the types
 * must share the company's country.
 */
export function checkAttendanceWorkEntryTypeId(
  values: CheckAttendanceWorkEntryTypeValues,
): string | null {
  const countries = values.workEntryTypeCountryIds.filter(
    (countryId): countryId is bigint => countryId != null,
  );
  if (!values.calendarHasCompany && countries.length > 0) {
    return 'A working schedule not linked to a company cannot have a country defined on one of its work entry types.';
  }
  if (countries.some((countryId) => countryId !== values.calendarCountryId)) {
    return "The country of the work entry types linked to the attendances must be the same as the company's country.";
  }
  return null;
}

/**
 * `_is_work_period` (resource_calendar_attendance.py:69-78): an attendance
 * whose type counts as absence is not working time, though it stays in the
 * schedule.
 */
export function isWorkPeriod(
  workEntryType: WorkEntryTypeRef | null | undefined,
  superIsWorkPeriod: boolean,
): boolean {
  return (!workEntryType || workEntryType.countAs === 'working_time') && superIsWorkPeriod;
}

/** `resource.calendar.leaves` row, reduced to the fields the computes read. */
export interface ResourceCalendarLeave {
  readonly resourceId: bigint | null;
  /** `calendar_id.company_id.country_id.id`. */
  readonly calendarCompanyCountryId?: bigint | null;
  /** `company_id.country_id.id`. */
  readonly companyCountryId?: bigint | null;
}

export interface LeaveWorkEntryTypeValues {
  /** `env.company.country_id.id`. */
  readonly envCompanyCountryId: bigint | null;
  readonly leaves: readonly ResourceCalendarLeave[];
  /** `006.00` public holiday types grouped by `country_id` (null: no country). */
  readonly publicHolidayTypesByCountry: ReadonlyMap<bigint | null, bigint>;
  /** `hr_work_entry.generic_work_entry_type_public_holiday`. */
  readonly genericPublicHolidayTypeId?: bigint | null;
}

/** `country` of a leave: calendar company, then company, then environment (:23). */
function leaveCountryId(
  leave: ResourceCalendarLeave,
  envCompanyCountryId: bigint | null,
): bigint | null {
  return leave.calendarCompanyCountryId ?? leave.companyCountryId ?? envCompanyCountryId;
}

/**
 * `_compute_work_entry_type_id` (resource_calendar_leaves.py:18-34): global
 * leaves default to the public holiday type of their country, else the
 * generic one. Leaves of a resource keep their type. Returns the computed type
 * per leave (null: Odoo skips the assignment, the stored value stays).
 */
export function computeLeaveWorkEntryTypeIds(values: LeaveWorkEntryTypeValues): (bigint | null)[] {
  return values.leaves.map((leave) => {
    if (leave.resourceId != null) {
      return null;
    }
    const countryId = leaveCountryId(leave, values.envCompanyCountryId);
    return (
      values.publicHolidayTypesByCountry.get(countryId) ?? values.genericPublicHolidayTypeId ?? null
    );
  });
}

export interface LeaveAllowedWorkEntryTypeValues {
  /** `env.company.country_id.id`. */
  readonly envCompanyCountryId: bigint | null;
  readonly leaves: readonly ResourceCalendarLeave[];
  /** The types grouped by `country_id` (null: generic, no country). */
  readonly typesByCountry: ReadonlyMap<bigint | null, readonly bigint[]>;
}

/**
 * `_compute_allowed_work_entry_type_ids` (resource_calendar_leaves.py:36-47):
 * the types of the leave's country (calendar company, company, environment),
 * else the generic ones. Returns one id list per leave.
 */
export function computeLeaveAllowedWorkEntryTypeIds(
  values: LeaveAllowedWorkEntryTypeValues,
): bigint[][] {
  const genericTypes = values.typesByCountry.get(null) ?? [];
  return values.leaves.map((leave) => {
    const countryId = leaveCountryId(leave, values.envCompanyCountryId);
    const countryTypes = countryId == null ? undefined : values.typesByCountry.get(countryId);
    return [...(countryTypes ?? genericTypes)];
  });
}

/** `_copy_leave_vals` (resource_calendar_leaves.py:49-52): copy keeps the type. */
export function copyLeaveVals<T extends object>(
  values: T,
  workEntryTypeId: bigint | null,
): T & { workEntryTypeId: bigint | null } {
  return { ...values, workEntryTypeId };
}

/** A calendar day, re-exported for callers of the leave helpers. */
export type { CalendarDate };
