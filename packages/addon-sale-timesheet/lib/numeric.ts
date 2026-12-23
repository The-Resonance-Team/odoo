// Python-compatible numeric helpers.
//
// Python's round() rounds halves to even. The implementation below applies
// that rule to the decimal expansion of the float; Python itself rounds the
// exact binary value, so values whose binary representation sits just below a
// half (2.675) can differ. The callers only round values already produced at a
// UoM precision, and the ledger records the approximation.

export function pythonRound(value: number, digits = 0): number {
  if (!Number.isFinite(value)) {
    throw new Error('pythonRound expects a finite number');
  }
  const factor = 10 ** digits;
  const scaled = value * factor;
  const floor = Math.floor(scaled);
  const fraction = scaled - floor;
  if (fraction > 0.5) return (floor + 1) / factor;
  if (fraction < 0.5) return floor / factor;
  return (floor % 2 === 0 ? floor : floor + 1) / factor;
}

/**
 * `account.analytic.line._format_portal_hours` (addons/project/models/
 * account_analytic_line.py:10-18): signed hours and minutes, rounded to the
 * minute.
 */
export function formatPortalHours(hours: number): string {
  const sign = hours < 0 ? '-' : '';
  const totalMinutes = pythonRound(Math.abs(hours) * 60);
  const displayHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes - displayHours * 60;
  if (displayHours && minutes) return `${sign}${displayHours}h ${minutes}m`;
  if (displayHours) return `${sign}${displayHours}h`;
  return `${sign}${minutes}m`;
}

/** Python's str(list) for a list of strings, used in error messages. */
export function pythonStringList(values: readonly string[]): string {
  return `[${values.map((value) => `'${value}'`).join(', ')}]`;
}
