// Pure port of the full-day decision of an Indian leave request.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py:32-44
//   _l10n_in_is_full_day_request
// (pinned 67611077d3ee).

import { floatCompare } from './float-utils';
import type { HalfDayPeriod, RequestUnit } from './types';

export interface FullDayRequestInput {
  /** `work_entry_type_request_unit`. */
  readonly requestUnit: RequestUnit;
  readonly requestDateFromPeriod: HalfDayPeriod | null;
  readonly requestDateToPeriod: HalfDayPeriod | null;
  /** The `hours` argument; null or unset reads `numberOfHours` (:35). */
  readonly hours?: number | null;
  readonly numberOfHours: number;
  /**
   * The `default_hours` argument, usually `_l10n_in_get_default_leave_hours()`.
   * Odoo recomputes it when it is falsy (:34); the recomputed value is the
   * same schedule total, so 0 stays 0 here.
   */
  readonly defaultHours: number;
}

/**
 * `_l10n_in_is_full_day_request` (hr_leave.py:32-44): true when the requested
 * hours reach the schedule hours of the request period. Hour requests need a
 * non-zero schedule total; day and half-day requests are full when they span
 * more than a morning-to-afternoon pair, or when no schedule hours exist.
 */
export function isFullDayRequest(input: FullDayRequestInput): boolean {
  const defaultHours = input.defaultHours;
  const hours = input.hours ?? input.numberOfHours;
  if (input.requestUnit === 'hour') {
    return Boolean(defaultHours) && floatCompare(hours, defaultHours, 2) >= 0;
  }
  if (
    (input.requestDateFromPeriod !== input.requestDateToPeriod &&
      (input.requestDateFromPeriod !== 'pm' || input.requestDateToPeriod !== 'am')) ||
    !defaultHours
  ) {
    return true;
  }
  return floatCompare(hours, defaultHours, 2) >= 0;
}
