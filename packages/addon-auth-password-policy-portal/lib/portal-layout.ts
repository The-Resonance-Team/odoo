// Implementation (private): only index.ts is public (packages/README.md).
//
// Odoo 20 source: odoo-old/addons/auth_password_policy_portal/controllers.py
//   CustomerPortalPasswordPolicy._prepare_portal_layout_values :7-10
// It reads ir.config_parameter.get_int('auth_password_policy.minlength')
// (odoo/addons/base/models/ir_config_parameter.py:108-113).

/** Config parameter the portal reads for the new-password minimum length. */
export const PASSWORD_MINIMUM_LENGTH_PARAM = 'auth_password_policy.minlength';

/** Layout value the portal security template binds to the minlength attribute. */
export const PASSWORD_MINIMUM_LENGTH_KEY = 'password_minimum_length';

/** `ir.config_parameter.get_int` default when the parameter is unset or invalid. */
export const DEFAULT_PASSWORD_MINIMUM_LENGTH = 0;

// CPython int() for base 10: optional sign, digits, single underscores between
// digits. ASCII digits only (see the ledger's intentional differences).
const PYTHON_INT = /^[+-]?\d(?:_?\d)*$/;

/**
 * The conversion of `ir.config_parameter.get_int`: Python `int()` of the stored
 * string, or `fallback` when the value is missing, null or not an integer.
 */
export function parseOdooConfigInt(
  value: string | null | undefined,
  fallback: number = DEFAULT_PASSWORD_MINIMUM_LENGTH,
): number {
  if (value === null || value === undefined) return fallback;
  const trimmed = value.trim();
  if (!PYTHON_INT.test(trimmed)) return fallback;
  return Number(trimmed.replaceAll('_', ''));
}

/**
 * `auth_password_policy.minlength` as the portal reads it: an integer, 0 when
 * the parameter is unset or invalid.
 */
export function readPasswordMinimumLength(value: string | null | undefined): number {
  return parseOdooConfigInt(value, DEFAULT_PASSWORD_MINIMUM_LENGTH);
}

/**
 * The override's decision: add `password_minimum_length` to the inherited
 * portal layout values. The super() values and the sudo config read are the
 * caller's. Returns new values instead of mutating the input.
 */
export function preparePortalLayoutValues<T extends Record<string, unknown>>(
  layout: T,
  minimumLength: number,
): T & { password_minimum_length: number } {
  return { ...layout, [PASSWORD_MINIMUM_LENGTH_KEY]: minimumLength };
}
