// Pure leave interval helpers of the hr.work.entry version generation.
// Source: odoo-old/addons/hr_work_entry/models/hr_version.py:39-61 and
// :108-133, :225-239 (pinned 67611077d3ee).

import type { SourceInterval, WorkEntrySourceRecord } from './types';
import type { SourceIntervals } from './intervals';

/** The leave type of one resource.calendar.leaves record. */
export type LeaveWorkEntryTypeHook = (leave: WorkEntrySourceRecord) => bigint | null;

/** The _get_leave_work_entry_type_dates override seam: the slice and employee. */
export type LeaveWorkEntryTypeDatesHook = (
  leave: WorkEntrySourceRecord,
  dateFrom: Date,
  dateTo: Date,
  employeeId: bigint,
) => bigint | null;

/**
 * _get_leave_work_entry_type (base, :53-61): the leave's own work entry type.
 * hr_holidays returns the linked time off type instead.
 */
export function getLeaveWorkEntryType(leave: WorkEntrySourceRecord): bigint | null {
  return leave.workEntryTypeId;
}

/**
 * _get_leave_work_entry_type_dates (:39-51): the type of a leave for a slice.
 * The base implementation delegates to _get_leave_work_entry_type; the
 * date_from/date_to slice and the employee are the override seam used by
 * localizations (for example a sick leave that changes type after 30 days).
 * Bounds are naive UTC instants, as Odoo passes them.
 */
export function getLeaveWorkEntryTypeDates(
  leave: WorkEntrySourceRecord,
  dateFrom: Date,
  dateTo: Date,
  employeeId: bigint,
  hook: LeaveWorkEntryTypeDatesHook = (record) => getLeaveWorkEntryType(record),
): bigint | null {
  return hook(leave, dateFrom, dateTo, employeeId);
}

export interface IntervalLeaveWorkEntryTypeValues {
  readonly employeeId: bigint;
  /** hr_work_entry.generic_work_entry_type_leave, the env.ref fallback. */
  readonly genericLeaveWorkEntryTypeId: bigint | null;
  readonly getLeaveWorkEntryTypeDates?: (
    leave: WorkEntrySourceRecord,
    dateFrom: Date,
    dateTo: Date,
    employeeId: bigint,
  ) => bigint | null;
}

/**
 * _get_interval_leave_work_entry_type (:108-133): the type of the first leave
 * that contains the whole interval, else the generic leave type. The
 * bypassing codes are only read by the hr_holidays override; the base port
 * exposes them for an override hook.
 */
export function getIntervalLeaveWorkEntryType(
  interval: SourceInterval,
  leaves: readonly SourceInterval[],
  _bypassingCodes: readonly string[],
  values: IntervalLeaveWorkEntryTypeValues,
): bigint | null {
  for (const leave of leaves) {
    if (interval[0] >= leave[0] && interval[1] <= leave[1]) {
      for (const record of leave[2]) {
        return (values.getLeaveWorkEntryTypeDates ?? getLeaveWorkEntryTypeDates)(
          record,
          interval[0],
          interval[1],
          values.employeeId,
        );
      }
    }
  }
  return values.genericLeaveWorkEntryTypeId;
}

/**
 * _get_valid_leave_intervals (:225-239): filter or cut a leave interval
 * before generation. The base module keeps it unchanged; hr_holidays
 * attendance removes the parts where the employee worked.
 */
export function getValidLeaveIntervals(
  _attendances: SourceIntervals,
  interval: SourceInterval,
): readonly SourceInterval[] {
  return [interval];
}
