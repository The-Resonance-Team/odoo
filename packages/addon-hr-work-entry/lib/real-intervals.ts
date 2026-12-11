// Pure attendance and leave interval selection of the hr.work.entry version
// generation. Source: odoo-old/addons/hr_work_entry/models/hr_version.py
// :255-281, :461-503 and :534-546 (pinned 67611077d3ee).

import type { SourceInterval, WorkEntryVal } from './types';
import type { SourceIntervals } from './intervals';
import type { MoreVals } from './work-entry-type';
import { getIntervalWorkEntryType } from './work-entry-type';

/** Real attendance intervals: expected attendances minus absence and worked leaves. */
export type RealIntervals = SourceIntervals;

/**
 * _get_real_attendances (:461-473): expected attendances minus absence and
 * worked leaves. hr_holidays attendance also removes days with real
 * hr.attendance records through the override.
 */
export function getRealAttendances(
  attendances: SourceIntervals,
  leaves: SourceIntervals,
  workedLeaves: SourceIntervals,
): RealIntervals {
  return attendances.difference(leaves).difference(workedLeaves);
}

/**
 * _get_real_leaves_static (:475-483): for a static (calendar) version, the
 * parts of the leaves that overlap the expected attendances.
 */
export function getRealLeavesStatic(
  leaves: SourceIntervals,
  expectedAttendances: SourceIntervals,
): RealIntervals {
  return expectedAttendances.intersection(leaves);
}

/**
 * _get_real_leaves_static_attendance (:485-493): for an attendance-based
 * version the expected attendances are empty, so the leaves are intersected
 * with the working schedule intervals instead.
 */
export function getRealLeavesStaticAttendance(
  leaves: SourceIntervals,
  staticAttendances: SourceIntervals,
): RealIntervals {
  return staticAttendances.intersection(leaves);
}

/**
 * _get_real_worked_leaves (:495-503): working-time leaves minus the absence
 * intervals; an absence wins over a working-time leave.
 */
export function getRealWorkedLeaves(
  workedLeaves: SourceIntervals,
  realLeaves: SourceIntervals,
): RealIntervals {
  return workedLeaves.difference(realLeaves);
}

/**
 * has_static_work_entries (:534-546): whether worked time comes from the
 * working schedule. The base module returns true; hr_holidays attendance
 * overrides it with `not attendance_based`, carried by the version input.
 */
export function hasStaticWorkEntries(
  version: { readonly staticWorkEntries?: boolean } = {},
): boolean {
  return version.staticWorkEntries ?? true;
}

export interface RealAttendanceWorkEntryValues {
  readonly intervals: Iterable<SourceInterval>;
  readonly employeeId: bigint;
  readonly versionId: bigint;
  readonly companyId: bigint | null;
  readonly defaultWorkEntryTypeId: bigint | null;
  readonly getIntervalWorkEntryType?: (
    interval: SourceInterval,
    defaultWorkEntryTypeId: bigint | null,
  ) => bigint | null;
  readonly getMoreValsAttendanceInterval?: (interval: SourceInterval) => MoreVals;
}

/**
 * _get_real_attendance_work_entry_vals (:255-281): one raw value per
 * attendance interval, with the type of the interval payload (or the default
 * type), the employee, version and company recordsets and the extension pairs.
 * Bounds are the UTC instants, Odoo's astimezone(UTC).replace(tzinfo=None).
 */
export function getRealAttendanceWorkEntryVals(
  values: RealAttendanceWorkEntryValues,
): WorkEntryVal[] {
  const result: WorkEntryVal[] = [];
  const intervalType = values.getIntervalWorkEntryType ?? getIntervalWorkEntryType;
  const moreVals = values.getMoreValsAttendanceInterval ?? (() => []);
  for (const interval of values.intervals) {
    const extra = Object.fromEntries(moreVals(interval));
    result.push({
      dateStart: interval[0],
      dateStop: interval[1],
      workEntryTypeId: intervalType(interval, values.defaultWorkEntryTypeId),
      employeeId: values.employeeId,
      versionId: values.versionId,
      companyId: values.companyId,
      ...extra,
    });
  }
  return result;
}
