// Server-side password policy, ported from Odoo 20
// addons/auth_password_policy/models/res_users.py and res_config_settings.py.

/** The `ir.config_parameter` key shared by the models, the data and the views. */
export const MINIMUM_PASSWORD_LENGTH_PARAMETER = 'auth_password_policy.minlength';

/**
 * Installed minimum length, from the addon's `noupdate="1"` data record.
 *
 * Odoo 20 source: addons/auth_password_policy/data/defaults.xml:2-7
 */
export const DEFAULT_MINIMUM_PASSWORD_LENGTH = 8;

/** Policy the backend password meter receives. */
export interface PasswordPolicy {
  minlength: number;
}

/**
 * Policy returned by `res.users.get_password_policy`.
 *
 * Odoo 20 source: addons/auth_password_policy/models/res_users.py:9-14. The
 * `ir.config_parameter` sudo read and `get_int` (0 when the key is unset) are
 * the caller's.
 */
export function getPasswordPolicy(minlength: number): PasswordPolicy {
  return { minlength };
}

/**
 * Clamps a minimum length to a natural number.
 *
 * Odoo 20 source: addons/auth_password_policy/models/res_config_settings.py:11-15
 * (`_on_change_mins`): `max(0, value or 0)`. NaN is falsy in JavaScript, like
 * None in Python, so it becomes 0 too.
 */
export function normalizeMinimumLength(minlength: number | null | undefined): number {
  return Math.max(0, minlength || 0);
}

/**
 * Failure message for one password shorter than the minimum.
 *
 * Odoo 20 source: addons/auth_password_policy/models/res_users.py:30.
 */
export function passwordPolicyFailureMessage(minlength: number, currentCount: number): string {
  return `Your password must contain at least ${minlength} characters and only has ${currentCount}.`;
}

/**
 * One failure per non-empty password shorter than the minimum, in input
 * order.
 *
 * Odoo 20 source: addons/auth_password_policy/models/res_users.py:21-30
 * (`_check_password_policy` loop). Falsy passwords are skipped, and a password
 * exactly at the minimum passes (`len(password) < minlength`).
 */
export function collectPasswordPolicyFailures(
  passwords: Iterable<string | null | undefined>,
  minlength: number,
): string[] {
  const failures: string[] = [];
  for (const password of passwords) {
    if (!password) {
      continue;
    }
    if (password.length < minlength) {
      failures.push(passwordPolicyFailureMessage(minlength, password.length));
    }
  }
  return failures;
}

/** Raised where Odoo raises `UserError`. */
export class PasswordPolicyError extends Error {
  readonly failures: readonly string[];

  constructor(failures: readonly string[]) {
    super(failures.join('\n\n '));
    this.name = 'PasswordPolicyError';
    this.failures = failures;
  }
}

/**
 * Checks a batch of passwords and throws their joined failures.
 *
 * Odoo 20 source: addons/auth_password_policy/models/res_users.py:21-33
 * (`_check_password_policy`, raising `UserError` with `'\n\n '.join(failures)`).
 */
export function checkPasswordPolicy(
  passwords: Iterable<string | null | undefined>,
  minlength: number,
): void {
  const failures = collectPasswordPolicyFailures(passwords, minlength);
  if (failures.length > 0) {
    throw new PasswordPolicyError(failures);
  }
}
