// Time and rounding helpers shared by the hr.attendance ports.
// Source: odoo-old/odoo/tools/date_utils.py (time_to_float) and Python's
// round(), used by _compute_display_name (hr_attendance.py:146).

/** `time_to_float` (odoo/tools/date_utils.py): a duration in milliseconds as hours. */
export function timeToFloat(durationMs: number): number {
  return durationMs / 3_600_000;
}

/**
 * Python's `round()` on a float: halves round to even, unlike `Math.round`
 * (halves away from zero). `_compute_display_name` rounds the worked minutes
 * with it (hr_attendance.py:146).
 */
export function pythonRound(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) {
    return floor + 1;
  }
  if (fraction < 0.5) {
    return floor;
  }
  return floor % 2 === 0 ? floor : floor + 1;
}
