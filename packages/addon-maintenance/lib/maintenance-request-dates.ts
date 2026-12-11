// Pure ports of the maintenance.request schedule, duration and constraint
// checks.
// Source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), lines 339-365 and the `_order` at 244.

import { addHours, type OdooDateTime } from './dates';
import { pythonRound } from './maintenance-common';

/** The scheduled-interval messages (`:343`, `:345`). */
export const SCHEDULE_BOTH_MESSAGE =
  'Scheduled Date and Scheduled End must either both be set or both be empty.';
export const SCHEDULE_ORDER_MESSAGE = 'End date cannot be earlier than start date.';
/** The repeat-interval message (`:365`). */
export const REPEAT_INTERVAL_MESSAGE = 'The repeat interval cannot be less than 1.';

/** `_compute_schedule_end` (`:348-350`): one hour after the schedule date. */
export function computeScheduleEnd(scheduleDate: OdooDateTime | null): OdooDateTime | null {
  return scheduleDate ? addHours(scheduleDate, 1) : null;
}

/**
 * `_compute_duration` (`:353-359`): the difference in hours rounded to two
 * decimals with Python's round, or zero when either bound is missing.
 */
export function computeDuration(
  scheduleDate: OdooDateTime | null,
  scheduleEnd: OdooDateTime | null,
): number {
  if (!scheduleDate || !scheduleEnd) return 0;
  const start = Date.parse(scheduleDate.replace(' ', 'T') + 'Z');
  const end = Date.parse(scheduleEnd.replace(' ', 'T') + 'Z');
  return pythonRound((end - start) / 1000 / 3600, 2);
}

/**
 * `_check_schedule_interval` (`:340-345`): the first message when exactly one
 * bound is set, the second when the start is after the end. Null means valid.
 */
export function checkScheduleInterval(values: {
  readonly scheduleDate: OdooDateTime | null;
  readonly scheduleEnd: OdooDateTime | null;
}): string | null {
  if ((values.scheduleDate !== null) !== (values.scheduleEnd !== null)) {
    return SCHEDULE_BOTH_MESSAGE;
  }
  if (values.scheduleDate && values.scheduleEnd && values.scheduleDate > values.scheduleEnd) {
    return SCHEDULE_ORDER_MESSAGE;
  }
  return null;
}

/** `_check_repeat_interval` (`:362-365`): an interval below one is invalid. */
export function checkRepeatInterval(repeatInterval: number): string | null {
  return repeatInterval < 1 ? REPEAT_INTERVAL_MESSAGE : null;
}

/**
 * `_order = "id desc"` (`:244`): newest request first. Ids are opaque, so
 * only the descending id order is claimed.
 */
export function compareRequestOrder(left: bigint, right: bigint): number {
  return left < right ? 1 : left > right ? -1 : 0;
}

/**
 * `_compute_recurring_maintenance` (`:426-429`): a non-preventive request is
 * never recurring; a preventive one keeps the current value.
 */
export function computeRecurringMaintenance(values: {
  readonly maintenanceType: string;
  readonly recurringMaintenance: boolean;
}): boolean {
  if (values.maintenanceType !== 'preventive') return false;
  return values.recurringMaintenance;
}
