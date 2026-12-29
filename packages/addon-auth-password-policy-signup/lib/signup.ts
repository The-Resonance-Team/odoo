// Pure ports of auth_password_policy_signup server-side decisions.
// Sources: odoo-old/addons/auth_password_policy_signup
//   controllers.py
//     AddPolicyData.get_auth_signup_config :7-10
//   models/ir_http.py
//     IrHttp._get_translation_frontend_modules_name :9-11
// and the ir.config_parameter.get_int conversion it calls
// (odoo/addons/base/models/ir_config_parameter.py :108-113, :131-162).
// The request, the ir.config_parameter recordset and the ir.http recordset
// stay with the caller: these functions take and return plain values.

/** The module whose frontend translations the signup page needs. */
export const AUTH_PASSWORD_POLICY_MODULE = 'auth_password_policy';

export type SignupConfig = Readonly<Record<string, unknown>>;

// Python's int() accepts surrounding whitespace, a sign and digits. It also
// accepts underscores between digits and non-ASCII decimal digits; those two
// forms are not reproduced (docs/diff/auth_password_policy_signup.md).
const PYTHON_INT = /^\s*[+-]?\d+\s*$/;

/**
 * ir.config_parameter.get_int: `int(value)` for a stored value, the default
 * for a missing, undefined or invalid one (ValueError).
 */
export function configInt(rawValue: string | null | undefined, defaultValue = 0): number {
  if (rawValue === null || rawValue === undefined || !PYTHON_INT.test(rawValue)) {
    return defaultValue;
  }
  const value = Number(rawValue);
  // Number keeps the sign of '-0'; Python's int('-0') is 0.
  return value === 0 ? 0 : value;
}

/**
 * AddPolicyData.get_auth_signup_config: copy the signup config and override
 * `password_minimum_length` with the `auth_password_policy.minlength`
 * parameter read as an int (default 0).
 */
export function signupConfigWithPasswordPolicy(
  baseConfig: SignupConfig,
  minimumLengthParameter: string | null | undefined,
  defaultValue = 0,
): Record<string, unknown> {
  return {
    ...baseConfig,
    password_minimum_length: configInt(minimumLengthParameter, defaultValue),
  };
}

/**
 * IrHttp._get_translation_frontend_modules_name: the inherited module list
 * plus `auth_password_policy` (http_routing's default base is `['web']`).
 */
export function frontendTranslationModules(baseModules: readonly string[]): string[] {
  return [...baseModules, AUTH_PASSWORD_POLICY_MODULE];
}
