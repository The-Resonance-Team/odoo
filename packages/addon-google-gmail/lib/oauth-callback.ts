// Pure decisions of the google_gmail OAuth callback controller.
// Source: odoo-old/addons/google_gmail/controllers/main.py:19-139.

import { pythonStr } from './python-values';

/** Error page text and redirect (controllers/main.py:30-33). */
export const GMAIL_OAUTH_ERROR_MESSAGE = 'An error occurred during the authentication process.';
export const GMAIL_OAUTH_ERROR_REDIRECT = '/odoo';

export interface GmailOauthState {
  readonly model: string;
  readonly recordId: number;
  readonly csrfToken: string;
}

/** Python int() for the JSON values a state can carry; null when it would raise. */
function pythonInt(value: unknown): number | null {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number') return Number.isFinite(value) ? Math.trunc(value) : null;
  if (typeof value === 'string') {
    const text = value.trim();
    return /^[+-]?\d+$/.test(text) ? Number.parseInt(text, 10) : null;
  }
  return null;
}

/**
 * google_gmail_callback state decoding (controllers/main.py:35-42):
 * json.loads(state) then state['model'], state['id'] and state['csrf_token'];
 * any exception is a Forbidden in Odoo, null here. The later int(rec_id) and
 * consteq also reject a state that does not coerce; the port folds those into
 * null as well.
 */
export function parseGmailOauthState(raw: string | null | undefined): GmailOauthState | null {
  if (raw === null || raw === undefined) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
  const state = parsed as Record<string, unknown>;
  if (!('model' in state) || !('id' in state) || !('csrf_token' in state)) return null;
  const recordId = pythonInt(state.id);
  if (recordId === null || typeof state.model !== 'string') return null;
  const csrfToken = typeof state.csrf_token === 'string' ? state.csrf_token : '';
  return { model: state.model, recordId, csrfToken };
}

/** hmac.compare_digest for ASCII strings (odoo/tools/misc.py:1641). */
function constantTimeEquals(left: string, right: string): boolean {
  const isAscii = (value: string): boolean =>
    [...value].every((char) => (char.codePointAt(0) as number) <= 0x7f);
  if (!isAscii(left) || !isAscii(right)) {
    throw new TypeError('comparing strings with non-ASCII characters is not supported');
  }
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

/**
 * CSRF guard of _get_gmail_record (controllers/main.py:84-86): an empty token
 * or one that differs from the record's token is rejected.
 */
export function isValidGmailCsrfToken(
  received: string | null | undefined,
  expected: string,
): boolean {
  if (!received) return false;
  return constantTimeEquals(received, expected);
}

export interface GmailRedirectInput {
  readonly modelName: string;
  readonly recordId: number;
  readonly outgoingMailServerId: number | false | null;
  readonly isAdmin: boolean;
  readonly userId: number;
}

/**
 * _get_redirect_url (controllers/main.py:125-139): back to the record form for
 * an admin editing a standard server, otherwise to the user preferences.
 */
export function computeGmailRedirectUrl(input: GmailRedirectInput): string {
  const isStandardServer =
    input.modelName === 'ir.mail_server' && input.recordId === input.outgoingMailServerId;
  if (!isStandardServer && input.isAdmin) return `/odoo/${input.modelName}/${input.recordId}`;
  return `/odoo/my-preferences/${input.userId}`;
}

export interface GmailEmailCheckInput {
  readonly modelName: string;
  readonly ownerUserId: number | false | null;
  readonly isAdmin: boolean;
  readonly verifiedEmail: boolean;
  readonly email: string | null;
  readonly serverEmail: string | null;
  /** email_normalize(response.get('email')); normalization is Odoo core. */
  readonly normalizedEmail: string | null;
  /** email_normalize(record[record._email_field]). */
  readonly normalizedServerEmail: string | null;
}

/**
 * _check_email_and_redirect_to_gmail_record guard (controllers/main.py:90-115):
 * for an outgoing server owned by a user, or for a non-admin, the Gmail login
 * email must be verified and match the server email; the mismatch message is
 * returned, null means the check passed or does not apply.
 */
export function checkGmailEmailMatch(input: GmailEmailCheckInput): string | null {
  const applies =
    input.modelName === 'ir.mail_server' && (Boolean(input.ownerUserId) || !input.isAdmin);
  if (!applies) return null;
  if (!input.verifiedEmail || input.normalizedEmail !== input.normalizedServerEmail) {
    return (
      `Oops, you're creating an authorization to send from ${pythonStr(input.email)} ` +
      `but your address is ${pythonStr(input.serverEmail)}. Make sure your addresses match!`
    );
  }
  return null;
}

export interface GmailCallbackTokens {
  readonly accessToken: string;
  readonly expiration: number;
  readonly refreshToken: string;
}

export interface GmailTokenStoragePlan {
  readonly active: true;
  readonly google_gmail_access_token: string;
  readonly google_gmail_access_token_expiration: number;
  readonly google_gmail_refresh_token: string;
}

/**
 * The successful callback write (controllers/main.py:117-122): activate the
 * server and store both tokens and the expiration.
 */
export function planGmailTokenStorage(tokens: GmailCallbackTokens): GmailTokenStoragePlan {
  return {
    active: true,
    google_gmail_access_token: tokens.accessToken,
    google_gmail_access_token_expiration: tokens.expiration,
    google_gmail_refresh_token: tokens.refreshToken,
  };
}
