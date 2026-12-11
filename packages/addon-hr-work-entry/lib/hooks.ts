// The override seams of the hr.work.entry version generation, the pure form
// of the methods extensions override in Odoo 20
// (odoo-old/addons/hr_work_entry/models/hr_version.py, pinned 67611077d3ee).
// Every hook is optional; the base module behavior is the default.

import type { SourceInterval, VersionRef, WorkEntrySourceRecord } from './types';
import type { SourceIntervals } from './intervals';
import type { MoreVals } from './work-entry-type';
import type { IntervalLeaveWorkEntryTypeValues } from './leave-intervals';

/**
 * Extension points, one per overridable method of the slice:
 * _get_valid_leave_intervals (:225), _get_more_vals_attendance_interval
 * (:63), _get_more_vals_leave_interval (:81),
 * _get_bypassing_work_entry_type_codes (:96),
 * _get_leave_work_entry_type / _get_leave_work_entry_type_dates (:39-61),
 * _get_interval_leave_work_entry_type (:108),
 * _get_interval_work_entry_type (:210),
 * _get_default_work_entry_type_id (:20), _get_real_attendances (:461),
 * _get_real_leaves_static (:475), _get_real_leaves_static_attendance (:485),
 * _get_real_worked_leaves (:495) and has_static_work_entries (:534).
 */
export interface WorkEntryGenerationHooks {
  getValidLeaveIntervals?: (
    attendances: SourceIntervals,
    interval: SourceInterval,
  ) => readonly SourceInterval[];
  getMoreValsAttendanceInterval?: (interval: SourceInterval) => MoreVals;
  getMoreValsLeaveInterval?: (
    interval: SourceInterval,
    leaves: readonly SourceInterval[],
  ) => MoreVals;
  getBypassingWorkEntryTypeCodes?: () => readonly string[];
  getLeaveWorkEntryType?: (leave: WorkEntrySourceRecord) => bigint | null;
  getLeaveWorkEntryTypeDates?: (
    leave: WorkEntrySourceRecord,
    dateFrom: Date,
    dateTo: Date,
    employeeId: bigint,
  ) => bigint | null;
  getIntervalLeaveWorkEntryType?: (
    interval: SourceInterval,
    leaves: readonly SourceInterval[],
    bypassingCodes: readonly string[],
    values: IntervalLeaveWorkEntryTypeValues,
  ) => bigint | null;
  getIntervalWorkEntryType?: (
    interval: SourceInterval,
    defaultWorkEntryTypeId: bigint | null,
  ) => bigint | null;
  getDefaultWorkEntryTypeId?: (version: VersionRef) => bigint | null;
  getRealAttendances?: (
    attendances: SourceIntervals,
    leaves: SourceIntervals,
    workedLeaves: SourceIntervals,
  ) => SourceIntervals;
  getRealLeavesStatic?: (
    leaves: SourceIntervals,
    expectedAttendances: SourceIntervals,
  ) => SourceIntervals;
  getRealLeavesStaticAttendance?: (
    leaves: SourceIntervals,
    staticAttendances: SourceIntervals,
  ) => SourceIntervals;
  getRealWorkedLeaves?: (
    workedLeaves: SourceIntervals,
    realLeaves: SourceIntervals,
  ) => SourceIntervals;
  hasStaticWorkEntries?: (version: VersionRef) => boolean;
  /** The calendar attendance intervals of a resource (out-of-scope builder). */
  attendanceIntervals?: (
    calendarId: bigint | null,
    start: Date,
    stop: Date,
    resourceId: bigint | null,
  ) => SourceIntervals;
}
