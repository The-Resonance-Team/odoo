// Python float helpers shared by the survey ports.
// Source: CPython's round(float, ndigits) (banker's rounding of the exact
// binary value) and odoo-old/odoo/tools/float_utils.py (pinned 67611077d3ee)
//   float_is_zero :170-197
// The repo convention applies: Odoo naive datetimes are Date values whose UTC
// fields carry the wall clock.

/**
 * Python's round(value, ndigits): round half to even on the exact decimal
 * expansion of the binary value. JS Math.round is half away from zero, so the
 * tie rule differs; the expansion is read from toFixed(20), which is exact for
 * ordinary magnitudes but can leave a tie decision to digit 21 (unknown).
 */
export function pythonRound(value: number, ndigits: number): number {
  if (!Number.isFinite(value) || value === 0) {
    return value;
  }
  const sign = value < 0 ? -1 : 1;
  const abs = Math.abs(value);
  if (abs >= 1e21) {
    return sign * Number(abs.toFixed(ndigits));
  }
  const [intPart, fracPart = ''] = abs.toFixed(20).split('.');
  const kept = fracPart.slice(0, ndigits);
  const rest = fracPart.slice(ndigits);
  let scaled = Number(intPart + kept);
  const first = rest[0] ?? '0';
  const restNonZero = /[1-9]/.test(rest.slice(1));
  if (first > '5' || (first === '5' && (restNonZero || scaled % 2 === 1))) {
    scaled += 1;
  }
  return (sign * scaled) / 10 ** ndigits;
}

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
