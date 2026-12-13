// Python float helpers shared by the survey ports.
// Source: odoo-old/odoo/tools/float_utils.py (pinned 67611077d3ee)
//   float_is_zero :170-197
// The repo convention applies: Odoo naive datetimes are Date values whose UTC
// fields carry the wall clock.

/** odoo float_round at a fixed precision, half up on the magnitude. */
function roundHalfUp(value: number, precisionDigits: number): number {
  const factor = 10 ** precisionDigits;
  return Math.floor(Math.abs(value) * factor + 0.5) / factor;
}

/**
 * float_is_zero(value, precision_digits=6) (float_utils.py:170-197): true when
 * the value rounds to a magnitude below the 6-digit epsilon. The Odoo
 * float_round epsilon handling is simplified to half-up rounding.
 */
export function floatIsZero(value: number, precisionDigits = 6): boolean {
  const epsilon = 10 ** -precisionDigits;
  return value === 0.0 || roundHalfUp(value, precisionDigits) < epsilon;
}
