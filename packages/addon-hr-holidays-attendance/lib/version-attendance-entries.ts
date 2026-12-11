// Pure plan of the attendance half of hr.version._get_version_work_entries_values.
// Source: odoo-old/addons/hr_holidays_attendance/models/hr_version.py:46-172
// (pinned 67611077d3ee). The searches, the ZoneInfo lookup, the super call and
// the dict-to-recordset wiring stay in the caller.

import { Intervals } from '@odoo/addon-resource';

import { localDayEnd, localDayOf, localDayStart } from './tz';
import { hasStaticWorkEntries, resolveIntervalsBySequence } from './version-attendance';

/** One work entry type reduced to what the resolution orders by. */
export interface WorkEntryTypeRef {
  readonly id: bigint;
  readonly sequence: number;
}

/** One hr.attendance, reduced to the fields this plan reads. */
export interface AttendanceRecord {
  readonly id: bigint;
  readonly employeeId: bigint;
  /** `check_in`, naive UTC. */
  readonly checkIn: Date;
  /** `check_out`, naive UTC. */
  readonly checkOut: Date;
  readonly breakDuration: number;
  /** `work_entry_type_id`; null falls back on the version default. */
  readonly workEntryType: WorkEntryTypeRef | null;
  /** `source_attendance_id.check_out`; null when this attendance has no source. */
  readonly sourceAttendanceCheckOut: Date | null;
}

/** One validated working-time leave overlapping the period. */
export interface WorkingTimeLeave {
  readonly employeeId: bigint;
  readonly resourceId: bigint;
  /** `date_from`, naive UTC. */
  readonly dateFrom: Date;
  /** `date_to`, naive UTC. */
  readonly dateTo: Date;
  readonly numberOfHours: number;
  readonly workEntryType: WorkEntryTypeRef;
}

/** One hr.version, reduced to what this plan reads. */
export interface VersionAttendanceInfo {
  readonly id: bigint;
  readonly employeeId: bigint;
  readonly resourceId: bigint;
  readonly companyId: bigint;
  /** `version._get_tz()`. */
  readonly tz: string;
  readonly attendanceBased: boolean;
  /** `version._get_default_work_entry_type_id()`, resolved to its sequence. */
  readonly defaultWorkEntryType: WorkEntryTypeRef;
}

export interface VersionAttendanceValues {
  readonly versions: readonly VersionAttendanceInfo[];
  /** The validated, closed attendances of the period. */
  readonly attendances: readonly AttendanceRecord[];
  /** The working-time leaves of the period, validated. */
  readonly workingTimeLeaves: readonly WorkingTimeLeave[];
}

/** One attendance-derived work entry value (:146-155). */
export interface AttendanceWorkEntryValues {
  readonly dateStart: Date;
  readonly dateStop: Date;
  readonly workEntryTypeId: bigint;
  readonly employeeId: bigint;
  readonly versionId: bigint;
  readonly companyId: bigint;
  readonly fromAttendance: true;
  /** The `('attendance_ids', attendance)` extras; empty when no source attendance matched. */
  readonly attendanceIds: readonly bigint[];
}

export interface VersionAttendancePlan {
  readonly knockedDayIntervals: ReadonlyMap<bigint, Intervals<Date, null>>;
  readonly timeOnIntervals: ReadonlyMap<bigint, Intervals<Date, null>>;
  readonly attCoverageIntervals: ReadonlyMap<bigint, Intervals<Date, null>>;
  readonly attendanceValues: readonly AttendanceWorkEntryValues[];
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list) {
    list.push(value);
  } else {
    map.set(key, [value]);
  }
}

function rangeKey(start: Date, stop: Date): string {
  return `${start.getTime()}:${stop.getTime()}`;
}

function keepDistinct(items: Iterable<readonly [Date, Date, null]>): Intervals<Date, null> {
  return new Intervals<Date, null>(items, { keepDistinct: true });
}

/**
 * `_get_version_work_entries_values` (:46-172), the pure part: it builds the
 * three context interval maps (knocked days, worked time, attendance coverage)
 * and the attendance work entry values, and returns them. It does not run the
 * base generation; the caller passes base_vals + these values on.
 */
export function planVersionAttendanceWorkEntries(
  values: VersionAttendanceValues,
): VersionAttendancePlan {
  const knockedRaw = new Map<bigint, [Date, Date, null][]>();
  const timeOnRaw = new Map<bigint, [Date, Date, null][]>();
  const attCoverageRaw = new Map<bigint, [Date, Date, null][]>();
  const attendanceValues: AttendanceWorkEntryValues[] = [];

  const workingTimeIntervals = new Map<bigint, [Date, Date, WorkEntryTypeRef][]>();
  for (const leave of values.workingTimeLeaves) {
    // `if leave.number_of_hours`: a zero-hour leave contributes nothing.
    if (!leave.numberOfHours) continue;
    push(timeOnRaw, leave.resourceId, [leave.dateFrom, leave.dateTo, null]);
    push(workingTimeIntervals, leave.resourceId, [
      leave.dateFrom,
      leave.dateTo,
      leave.workEntryType,
    ]);
  }

  for (const version of values.versions) {
    const resourceId = version.resourceId;
    const staticWorkEntries = hasStaticWorkEntries(version.attendanceBased);
    const rawAttendances: [Date, Date, WorkEntryTypeRef][] = [];
    const attendanceByRange = new Map<string, AttendanceRecord>();

    for (const attendance of values.attendances) {
      if (attendance.employeeId !== version.employeeId) continue;
      const checkIn = attendance.checkIn;
      const checkOut = attendance.checkOut;
      // Deficit outputs start after the source check_out (unworked time): excluded from time_on.
      if (
        attendance.sourceAttendanceCheckOut === null ||
        attendance.checkIn.getTime() < attendance.sourceAttendanceCheckOut.getTime()
      ) {
        push(timeOnRaw, resourceId, [checkIn, checkOut, null]);
      }
      if (staticWorkEntries) {
        // `check_in.astimezone(tz).date()`: the employee's local day, not the UTC day.
        const startDay = localDayOf(checkIn, version.tz);
        const endDay = localDayOf(checkOut, version.tz);
        push(knockedRaw, resourceId, [
          localDayStart(startDay, version.tz),
          localDayEnd(endDay, version.tz),
          null,
        ]);
      }
      // Exclude the break from the worked time.
      const workCheckOut = attendance.breakDuration
        ? new Date(checkOut.getTime() - attendance.breakDuration * 3_600_000)
        : checkOut;
      if (workCheckOut.getTime() > checkIn.getTime()) {
        const workEntryType = attendance.workEntryType ?? version.defaultWorkEntryType;
        rawAttendances.push([checkIn, workCheckOut, workEntryType]);
        attendanceByRange.set(rangeKey(checkIn, workCheckOut), attendance);
      }
    }

    // Priority-resolve attendance against working-time leave (lower sequence wins).
    const leaveIntervals = workingTimeIntervals.get(resourceId) ?? [];
    const combined = [...rawAttendances, ...leaveIntervals];
    for (const [segStart, segStop, workEntryType] of resolveIntervalsBySequence(combined)) {
      const leaveWon = leaveIntervals.some(
        ([leaveStart, leaveStop, leaveWet]) =>
          leaveStart.getTime() <= segStart.getTime() &&
          segStop.getTime() <= leaveStop.getTime() &&
          leaveWet.id === workEntryType.id,
      );
      if (leaveWon) continue;
      // The source record of the segment: an exact match, else the first raw
      // attendance that contains it.
      let source: AttendanceRecord | undefined = attendanceByRange.get(rangeKey(segStart, segStop));
      if (!source) {
        for (const [start, stop] of rawAttendances) {
          if (start.getTime() <= segStart.getTime() && stop.getTime() >= segStop.getTime()) {
            source = attendanceByRange.get(rangeKey(start, stop));
            break;
          }
        }
      }
      push(attCoverageRaw, resourceId, [segStart, segStop, null]);
      attendanceValues.push({
        dateStart: segStart,
        dateStop: segStop,
        workEntryTypeId: workEntryType.id,
        employeeId: version.employeeId,
        versionId: version.id,
        companyId: version.companyId,
        fromAttendance: true,
        attendanceIds: source ? [source.id] : [],
      });
    }
  }

  return {
    knockedDayIntervals: new Map(
      [...knockedRaw].map(([resourceId, items]) => [resourceId, keepDistinct(items)]),
    ),
    timeOnIntervals: new Map(
      [...timeOnRaw].map(([resourceId, items]) => [resourceId, keepDistinct(items)]),
    ),
    attCoverageIntervals: new Map(
      [...attCoverageRaw].map(([resourceId, items]) => [resourceId, keepDistinct(items)]),
    ),
    attendanceValues,
  };
}
