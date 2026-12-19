// Pure ports of the auth_timeout delay display helpers.
// Source: odoo-old/addons/auth_timeout/models/res_groups.py (pinned
// 67611077d3ee):
//   human_readable_delay            :6-14
//   human_readable_delay_to_minutes :17-23
//   DELAY_UNITS                    :26-30

/** `DELAY_UNITS` selection values (res_groups.py:26-30); Odoo's labels equal the values. */
export const DELAY_UNITS = ['minutes', 'hours', 'days'] as const;

export type DelayUnit = (typeof DELAY_UNITS)[number];

/**
 * `human_readable_delay` (res_groups.py:6-14): split a delay in minutes into a
 * value and the largest unit that divides it evenly (1440 minutes = one day,
 * 60 minutes = one hour), keeping minutes when the delay is falsy.
 */
export function humanReadableDelay(minutes: number): readonly [number, DelayUnit] {
  if (!minutes) {
    return [minutes, 'minutes'];
  }
  if (minutes % 1440 === 0) {
    return [minutes / 1440, 'days'];
  }
  if (minutes % 60 === 0) {
    return [minutes / 60, 'hours'];
  }
  return [minutes, 'minutes'];
}

/**
 * `human_readable_delay_to_minutes` (res_groups.py:17-23): convert a delay in
 * the given unit back to minutes; any unit other than days or hours is minutes.
 */
export function humanReadableDelayToMinutes(delay: number, unit: DelayUnit): number {
  if (unit === 'days') {
    return delay * 1440;
  }
  if (unit === 'hours') {
    return delay * 60;
  }
  return delay;
}
