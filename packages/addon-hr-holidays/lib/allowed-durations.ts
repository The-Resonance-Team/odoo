// Pure port of hr.leave's allowed request durations.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _compute_allowed_request_durations :361-364
//   _get_allowed_request_durations     :366-381

/** `work_entry_type.request_unit` (hr_work_entry_type.py:89-95). */
export type RequestUnit = 'day' | 'half_day' | 'hour';

/** `request_duration` values (hr_leave.py:366-381). */
export type RequestDuration = 'full' | 'am' | 'pm' | 'specific';

export interface AllowedRequestDurationsInput {
  /** `last_several_days`: the request spans more than one day. */
  readonly lastSeveralDays: boolean;
  /** `work_entry_type_request_unit`. */
  readonly requestUnit: RequestUnit;
}

/**
 * `_get_allowed_request_durations` (hr_leave.py:366-381), the body of
 * `_compute_allowed_request_durations` (:361-364): days for requests over
 * several days and types requested by day; half days for half-day types;
 * a specific duration as well for types requested in hours.
 */
export function computeAllowedRequestDurations(
  input: AllowedRequestDurationsInput,
): readonly RequestDuration[] {
  if (input.lastSeveralDays || input.requestUnit === 'day') {
    return ['full'];
  }
  if (input.requestUnit === 'half_day') {
    return ['full', 'am', 'pm'];
  }
  if (input.requestUnit === 'hour') {
    return ['full', 'am', 'pm', 'specific'];
  }
  return ['full'];
}
