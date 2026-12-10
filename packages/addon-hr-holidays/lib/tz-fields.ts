// Pure ports of the hr.leave timezone computes.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _compute_tz_mismatch :1156-1160
//   _compute_tz          :1162-1168

export interface TzInput {
  /** `env.user.tz`, unset (`False`) when the user has none. */
  readonly userTz: string | null;
  /**
   * `employee._get_tz(date_from)` when an employee is set; null without one.
   * The employee lookup (version tz, then partner, company, UTC) is addon-hr
   * behavior and the caller resolves it.
   */
  readonly employeeTz: string | null;
}

/** `_compute_tz` (hr_leave.py:1162-1168): the employee timezone, else the user's, else UTC. */
export function computeTz(input: TzInput): string {
  const fallback = input.userTz || 'UTC';
  return input.employeeTz || fallback;
}

export interface TzMismatchInput {
  /** `leave.tz`. */
  readonly tz: string | null;
  /** `env.user.tz`. */
  readonly userTz: string | null;
}

/** `_compute_tz_mismatch` (hr_leave.py:1156-1160): the request tz differs from the user's. */
export function computeTzMismatch(input: TzMismatchInput): boolean {
  return input.tz !== input.userTz;
}
