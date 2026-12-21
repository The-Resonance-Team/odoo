// Pure ports of the mail_plugin auth-code exchange.
// Source: odoo-old/addons/mail_plugin/controllers/authenticate.py (pinned
// 67611077d3ee): _get_auth_code_data :96-110, _generate_auth_code :112-128,
// auth_access_token :67-94, auth_check_version :58-62.
// HMAC secrets, API-key creation and the HTTP session are the caller's; the
// `sign` callback must stand in for odoo.tools.misc.hmac(env, 'mail_plugin', data).

import { b64decodeOrNull, b64encode } from './base64';

/** `auth_check_version()` returns 2 (authenticate.py:58-62). */
export const AUTH_CHECK_VERSION = 2;

/** `get_int('mail_plugin.access_token_expiration_days', 30)` default. */
export const DEFAULT_ACCESS_TOKEN_EXPIRATION_DAYS = 30;

/** Auth codes are valid for three minutes (authenticate.py:106-107). */
export const AUTH_CODE_MAX_AGE_SECONDS = 180;

/** The scope exchanged for a plugin API key (authenticate.py:80). */
export const OUTLOOK_AUTH_SCOPE = 'outlook';

/** API-key scope prefix (authenticate.py:83). */
export const PLUGIN_SCOPE_PREFIX = 'odoo.plugin.';

export interface AuthCodePayload {
  readonly scope: string;
  readonly name: string;
  /** Epoch seconds: `int(datetime.datetime.utcnow().timestamp())`. */
  readonly timestamp: number;
  readonly uid: number;
}

export interface EncodeAuthCodeInput extends AuthCodePayload {
  /**
   * `odoo.tools.misc.hmac(env, 'mail_plugin', data)`: a hexadecimal digest.
   * The secret and scope handling live in the caller.
   */
  readonly sign: (data: Uint8Array) => string;
}

/** Python's json.dumps ensure_ascii=True string escaping. */
function pythonJsonString(value: string): string {
  return JSON.stringify(value).replace(
    /[\u007f-\uffff]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}

/** `json.dumps(payload, sort_keys=True)` for this flat payload. */
function pythonJsonDumps(payload: AuthCodePayload): string {
  const entries = Object.entries(payload).sort(([left], [right]) =>
    left < right ? -1 : left > right ? 1 : 0,
  );
  const encoded = entries.map(
    ([key, value]) =>
      `${pythonJsonString(key)}: ${typeof value === 'number' ? String(value) : pythonJsonString(value)}`,
  );
  return `{${encoded.join(', ')}}`;
}

/**
 * `_generate_auth_code(scope, name)` (authenticate.py:112-128): sort-keyed
 * JSON of `{scope, name, timestamp, uid}`, signed, then both parts base64
 * encoded and joined by '.'. The internal-user NotFound guard and the log
 * line are the caller's.
 */
export function encodeAuthCode(input: EncodeAuthCodeInput): string {
  const payload: AuthCodePayload = {
    scope: input.scope,
    name: input.name,
    timestamp: input.timestamp,
    uid: input.uid,
  };
  const data = new TextEncoder().encode(pythonJsonDumps(payload));
  const signature = new TextEncoder().encode(input.sign(data));
  return `${b64encode(data)}.${b64encode(signature)}`;
}

export interface DecodeAuthCodeOptions {
  /** Constant-time comparison of the decoded signature, e.g. hmac.compare_digest. */
  readonly verify: (data: Uint8Array, signature: Uint8Array) => boolean;
  /** Current epoch seconds (`datetime.datetime.utcnow()` at the pin). */
  readonly now: number;
  readonly maxAgeSeconds?: number;
}

function isAuthCodePayload(value: unknown): value is AuthCodePayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const payload = value as Record<string, unknown>;
  return (
    typeof payload.scope === 'string' &&
    typeof payload.name === 'string' &&
    typeof payload.timestamp === 'number' &&
    typeof payload.uid === 'number'
  );
}

/**
 * `_get_auth_code_data(auth_code)` (authenticate.py:96-110): split on '.',
 * base64-decode both parts, verify the signature, parse the JSON payload,
 * then reject it when it is older than three minutes. A malformed code, bad
 * padding or a payload missing the typed fields returns null instead of
 * raising the Python ValueError/KeyError (see the ledger); the timestamp
 * comparison is in epoch seconds, which matches Odoo on a UTC server.
 */
export function decodeAuthCode(
  authCode: string,
  options: DecodeAuthCodeOptions,
): AuthCodePayload | null {
  const parts = authCode.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const data = b64decodeOrNull(parts[0] as string);
  const signature = b64decodeOrNull(parts[1] as string);
  if (!data || !signature || !options.verify(data, signature)) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(data));
  } catch {
    return null;
  }
  if (!isAuthCodePayload(parsed)) {
    return null;
  }
  const maxAgeSeconds = options.maxAgeSeconds ?? AUTH_CODE_MAX_AGE_SECONDS;
  if (options.now - parsed.timestamp > maxAgeSeconds) {
    return null;
  }
  return parsed;
}

export type AccessTokenError = 'Invalid code' | 'Invalid scope';

export type AccessTokenPlan =
  | { readonly kind: 'error'; readonly error: AccessTokenError }
  | {
      readonly kind: 'access-token';
      readonly scope: string;
      readonly name: string;
      readonly uid: number;
      readonly expirationDays: number;
    };

export interface AccessTokenInput {
  readonly authCode?: string | null;
  /** `_get_auth_code_data`; see decodeAuthCode. */
  readonly verifyAuthCode: (authCode: string) => AuthCodePayload | null;
  /** `get_int('mail_plugin.access_token_expiration_days', 30)`, null when unset. */
  readonly expirationDays?: number | null;
}

/**
 * `get_int` result normalization (authenticate.py:84-87): a missing
 * parameter uses 30, and a non-positive configured value also falls back
 * to 30.
 */
export function resolveAccessTokenExpirationDays(configured: number | null | undefined): number {
  if (configured === null || configured === undefined || configured <= 0) {
    return DEFAULT_ACCESS_TOKEN_EXPIRATION_DAYS;
  }
  return configured;
}

/**
 * `auth_access_token(auth_code)` (authenticate.py:67-94): an absent or
 * unverifiable code is 'Invalid code', a non-Outlook scope is 'Invalid
 * scope', then the API-key scope and expiration are decided. Creating the
 * key (`res.users.apikeys._generate`) is the caller's.
 */
export function planAccessToken(input: AccessTokenInput): AccessTokenPlan {
  if (!input.authCode) {
    return { kind: 'error', error: 'Invalid code' };
  }
  const payload = input.verifyAuthCode(input.authCode);
  if (!payload) {
    return { kind: 'error', error: 'Invalid code' };
  }
  if (payload.scope !== OUTLOOK_AUTH_SCOPE) {
    return { kind: 'error', error: 'Invalid scope' };
  }
  return {
    kind: 'access-token',
    scope: `${PLUGIN_SCOPE_PREFIX}${payload.scope}`,
    name: payload.name,
    uid: payload.uid,
    expirationDays: resolveAccessTokenExpirationDays(input.expirationDays),
  };
}
