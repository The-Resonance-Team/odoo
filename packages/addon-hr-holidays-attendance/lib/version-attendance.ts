// Pure parts of the hr_holidays_attendance hr.version extension (except the
// work-entry value planning, which lives in version-attendance-entries.ts).
// Source: odoo-old/addons/hr_holidays_attendance/models/hr_version.py:15-44,
// :174-229 (pinned 67611077d3ee), and hr_work_entry/models/hr_time_rule.py:31-47
// for the sequence resolution it delegates to. ORM recordsets, the super
// calls and the context plumbing stay in the caller.

import { Intervals } from '@odoo/addon-resource';

/** `has_static_work_entries` (:15-20): attendance-based versions have no static work entries. */
export function hasStaticWorkEntries(attendanceBased: boolean): boolean {
  return !attendanceBased;
}

/** The part of a version `_get_attendance_intervals` needs. */
export interface VersionAttendanceFlag {
  readonly resourceId: bigint;
  readonly attendanceBased: boolean;
}

/**
 * `_get_attendance_intervals` (:22-35): attendance-based versions get empty
 * intervals, calendar versions the schedule intervals of the super call.
 * `calendarIntervals` is that super result, keyed by resource id; a resource
 * present in both kinds ends with the calendar value, as Odoo's dict update.
 */
export function planAttendanceIntervals<T>(
  versions: readonly VersionAttendanceFlag[],
  calendarIntervals: ReadonlyMap<bigint, Intervals<Date, T>>,
): Map<bigint, Intervals<Date, T>> {
  const result = new Map<bigint, Intervals<Date, T>>();
  for (const version of versions) {
    if (!hasStaticWorkEntries(version.attendanceBased)) {
      result.set(version.resourceId, new Intervals<Date, T>());
    }
  }
  for (const [resourceId, intervals] of calendarIntervals) {
    result.set(resourceId, intervals);
  }
  return result;
}

/** `_get_work_entry_source_fields` (:37-40): also merge the attendance fields. */
export function getWorkEntrySourceFields(base: readonly string[]): string[] {
  return [...base, 'attendance_based', 'attendance_ids'];
}

/** A payload with the work entry type sequence `resolve_intervals_by_sequence` orders by. */
export interface SequencedPayload {
  readonly sequence: number;
  /**
   * The record id. Odoo's payload is an `hr.work.entry.type` recordset, and
   * `0n` is its empty form (`browse(False)`), which is falsy; an absent id
   * is a non-empty payload.
   */
  readonly id?: bigint;
}

/** `bool(payload)` of Odoo's recordset: an empty one is falsy. */
function isTruthyPayload(payload: SequencedPayload): boolean {
  return payload.id !== 0n;
}

/**
 * `resolve_intervals_by_sequence` (hr_work_entry/models/hr_time_rule.py:31-47):
 * for each non-overlapping sub-interval of the boundary times, the covering
 * payload with the lowest sequence; empty slices are dropped and a slice with
 * no covering payload is skipped. Ties keep the first payload in input order,
 * like Python's `min`. The `if best:` guard is the payload's truthiness: an
 * empty work entry type recordset (`id` 0n, when
 * `_get_default_work_entry_type_id()` returned False) drops the slice.
 */
export function resolveIntervalsBySequence<T extends SequencedPayload>(
  intervals: Iterable<readonly [Date, Date, T]>,
): [Date, Date, T][] {
  const valid = [...intervals].filter(([start, stop]) => stop.getTime() > start.getTime());
  if (valid.length === 0) return [];
  const times = [
    ...new Set(valid.flatMap(([start, stop]) => [start.getTime(), stop.getTime()])),
  ].sort((left, right) => left - right);
  const result: [Date, Date, T][] = [];
  for (let index = 0; index < times.length - 1; index += 1) {
    const start = times[index]!;
    const stop = times[index + 1]!;
    let best: T | null = null;
    for (const [intervalStart, intervalStop, payload] of valid) {
      if (intervalStart.getTime() <= start && stop <= intervalStop.getTime()) {
        if (best === null || payload.sequence < best.sequence) best = payload;
      }
    }
    if (best !== null && isTruthyPayload(best)) {
      result.push([new Date(start), new Date(stop), best]);
    }
  }
  return result;
}

export interface RealAttendancesValues<T> {
  readonly attendances: Intervals<Date, T>;
  /** Absences overlapping the attendances. */
  readonly leaves: Intervals<Date, T>;
  /** Working-time leaves overlapping the attendances. */
  readonly workedLeaves: Intervals<Date, T>;
  /** The local days that already have an attendance. */
  readonly knocked: Intervals<Date, T>;
}

/**
 * `_get_real_attendances` (:174-179): the attendances minus the knocked days,
 * the absences and the working-time leaves. `knocked` comes from the
 * `knocked_day_intervals` context, an empty Intervals when the resource has
 * none.
 */
export function getRealAttendances<T>(values: RealAttendancesValues<T>): Intervals<Date, T> {
  return values.attendances
    .difference(values.knocked)
    .difference(values.leaves)
    .difference(values.workedLeaves);
}

/**
 * `_generate_work_entries_postprocess_adapt_to_calendar` (:181-189): attendance
 * values and fully flexible versions keep their real duration (false); the
 * other versions defer to the base postprocess (true).
 */
export function shouldAdaptToCalendar(values: {
  readonly fromAttendance: boolean;
  readonly fullyFlexible: boolean;
}): boolean {
  if (values.fromAttendance) return false;
  if (values.fullyFlexible) return false;
  return true;
}

/**
 * `_get_more_vals_attendance_interval` (:191-197): the extra vals are
 * `('attendance_ids', attendance)` when the interval payload is an
 * hr.attendance. The base vals are the caller's.
 */
export function getMoreValsAttendanceInterval(values: {
  readonly isAttendance: boolean;
  readonly attendanceId: bigint | null;
}): readonly (readonly ['attendance_ids', bigint])[] {
  if (values.isAttendance && values.attendanceId != null) {
    return [['attendance_ids', values.attendanceId]];
  }
  return [];
}

export interface ValidLeaveIntervalContext<T> {
  /** `work_entry_type.count_as` of the interval. */
  readonly countAs: string | null;
  /** `time_on_intervals` of the resource: worked time. */
  readonly timeOn: Intervals<Date, T>;
  /** `att_coverage_intervals` of the resource: attendance segments that beat a working-time leave. */
  readonly attCoverage: Intervals<Date, T>;
}

/**
 * `_get_valid_leave_intervals` (:199-229): an absence is cut by the worked
 * time, a working-time leave by the attendance coverage; a null payload
 * (Odoo's empty recordset) or another count_as keeps the interval whole.
 */
export function getValidLeaveIntervals<T>(
  interval: readonly [Date, Date, T | null],
  context: ValidLeaveIntervalContext<T | null>,
): readonly (readonly [Date, Date, T | null])[] {
  const payload = interval[2];
  if (payload == null) return [interval];
  if (context.countAs === 'absence') {
    if (context.timeOn.isEmpty) return [interval];
    const intervals = new Intervals<Date, T | null>([interval], { keepDistinct: true });
    return [...intervals.difference(context.timeOn)];
  }
  if (context.countAs === 'working_time') {
    if (context.attCoverage.isEmpty) return [interval];
    const intervals = new Intervals<Date, T | null>([interval], { keepDistinct: true });
    return [...intervals.difference(context.attCoverage)];
  }
  return [interval];
}
