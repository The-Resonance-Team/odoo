// Trusted-device decisions of Odoo 20 auth_totp.
// Source: odoo-old/addons/auth_totp/ (pinned 67611077d3ee)
//   controllers/home.py:12-13, 22-85   cookie, age, remember branch
//   models/auth_totp.py:26-38          credential check and configured age
//
// The device rows (res.users.apikeys), the cookie itself, the session
// finalization and the redirects are the caller's.

export const TRUSTED_DEVICE_COOKIE = 'td_id';
export const TRUSTED_DEVICE_AGE_DAYS = 90;
const SECONDS_PER_DAY = 86400;

/**
 * _get_trusted_device_age (models/auth_totp.py:31-38): the
 * 'auth_totp.trusted_device_age' parameter in seconds, falling back to 90 days
 * when it is missing or not positive. `configuredDays` is the already-parsed
 * icp.get_int value.
 */
export function getTrustedDeviceAgeSeconds(configuredDays?: number | null): number {
  const days =
    typeof configuredDays === 'number' && configuredDays > 0
      ? configuredDays
      : TRUSTED_DEVICE_AGE_DAYS;
  return days * SECONDS_PER_DAY;
}

export interface DeviceCredentialCheckInput {
  readonly uid?: number | null;
  readonly scope: string;
  readonly key: string;
  /** auth_totp.device._check_credentials(scope=..., key=...): a user id or null. */
  readonly checkCredentials: (scope: string, key: string) => number | null | undefined;
}

/**
 * _check_credentials_for_uid (models/auth_totp.py:26-29): the device key must
 * resolve to the given user. The uid assertion is kept.
 */
export function checkDeviceCredentialsForUid(input: DeviceCredentialCheckInput): boolean {
  if (!input.uid) {
    throw new Error('uid is required');
  }
  return input.checkCredentials(input.scope, input.key) === input.uid;
}

export interface TrustedDeviceNameInput {
  readonly browser: string;
  readonly platform: string;
  readonly city?: string | null;
  readonly countryName?: string | null;
}

/** Python str.capitalize: first character upper, the rest lower. */
function pythonCapitalize(value: string): string {
  if (value.length === 0) {
    return value;
  }
  return value[0].toUpperCase() + value.slice(1).toLowerCase();
}

/**
 * The remember-device name (controllers/home.py:62-68):
 * "%(browser)s on %(platform)s", both capitalized, then the GeoIP city and
 * country when a city is known. Odoo would render a missing country as None;
 * the port renders an empty string, so callers should pass both or neither.
 */
export function buildTrustedDeviceName(input: TrustedDeviceNameInput): string {
  let name = `${pythonCapitalize(input.browser)} on ${pythonCapitalize(input.platform)}`;
  if (input.city) {
    name += ` (${input.city}, ${input.countryName ?? ''})`;
  }
  return name;
}

export interface TrustedDeviceCookieOptions {
  readonly maxAge: number;
  readonly httpOnly: true;
  readonly sameSite: 'Lax';
}

/**
 * The cookie set on remember (controllers/home.py:76-82): max_age is the
 * trusted device age in seconds, HttpOnly and SameSite=Lax.
 */
export function trustedDeviceCookieOptions(ageSeconds: number): TrustedDeviceCookieOptions {
  return { maxAge: ageSeconds, httpOnly: true, sameSite: 'Lax' };
}

export interface TrustedDeviceLoginInput {
  /** GET or POST as received. */
  readonly method: string;
  readonly cookieKey?: string | null;
  readonly uid: number;
  readonly checkCredentials: (scope: string, key: string) => number | null | undefined;
}

/**
 * The GET auto-login branch (controllers/home.py:31-42): with a pending user,
 * a GET request and a trusted-device cookie whose key belongs to that user,
 * the session is finalized without asking for a code.
 */
export function isTrustedDeviceLogin(input: TrustedDeviceLoginInput): boolean {
  if (input.method !== 'GET' || !input.cookieKey) {
    return false;
  }
  return checkDeviceCredentialsForUid({
    uid: input.uid,
    scope: 'browser',
    key: input.cookieKey,
    checkCredentials: input.checkCredentials,
  });
}
