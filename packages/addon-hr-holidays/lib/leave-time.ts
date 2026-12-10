// Pure time helpers of Odoo 20 hr.leave (hr_holidays).
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py:272-281 and
// odoo-old/odoo/tools/date_utils.py:77-90 (pinned 67611077d3ee).

import { roundCurrency } from '@odoo/pkg-currency';

export interface TimeOfDay {
  readonly hour: number;
  readonly minute: number;
}

/** `datetime.time.max`, which formats as 23:59. */
export const TIME_MAX: TimeOfDay = { hour: 23, minute: 59 };

/**
 * `float_to_time` (date_utils.py:77-90): hours to a wall-clock time, rounding
 * the minutes half-up and carrying a rounded 60 into the hour. 24h is
 * `time.max`. Like Python's `time()`, an hours value outside a day throws.
 */
export function floatToTime(hours: number): TimeOfDay {
  const integral = Math.trunc(hours);
  const fractional = hours - integral;
  let hour = integral;
  let minute = Math.trunc(roundCurrency(60 * fractional, 1));
  if (minute === 60) {
    hour += 1;
    minute = 0;
  }
  if (hour === 24 && minute === 0) {
    return TIME_MAX;
  }
  if (hour < 0 || hour > 23 || minute < 0) {
    throw new RangeError(`hour must be in 0..23, got ${hour}:${minute}`);
  }
  return { hour, minute };
}

/** `time.strftime('%H:%M')`. */
export function formatTimeOfDay(value: TimeOfDay): string {
  return `${String(value.hour).padStart(2, '0')}:${String(value.minute).padStart(2, '0')}`;
}

export interface TimeRuleTimeRangeValues {
  readonly requestHourFrom: number;
  readonly requestHourTo: number;
  readonly isTimeRuleTrimmed: boolean;
  /** `source_leave_id` is set. */
  readonly hasSourceLeave: boolean;
}

/**
 * `_compute_time_rule_time_range` (hr_leave.py:272-281): the `HH:MM → HH:MM`
 * label of rule-split and trimmed leaves, null otherwise.
 */
export function computeTimeRuleTimeRange(values: TimeRuleTimeRangeValues): string | null {
  if (!values.isTimeRuleTrimmed && !values.hasSourceLeave) {
    return null;
  }
  return `${formatTimeOfDay(floatToTime(values.requestHourFrom))} → ${formatTimeOfDay(
    floatToTime(values.requestHourTo),
  )}`;
}
