// Pure decisions of the microsoft_outlook OAuth callback controller.
// Source: odoo-old/addons/microsoft_outlook/controllers/main.py:20-142.

import { pythonStr } from './python-values';

/** Error page redirect fallback (controllers/main.py:32-35, 51-54). */
export const OUTLOOK_OAUTH_ERROR_REDIRECT = '/odoo';

export interface OutlookOauthState {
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
 * microsoft_outlook_callback state decoding (controllers/main.py:37-45):
 * json.loads(state) then state['model'], state['id'] and state['csrf_token'];
 * any exception is a Forbidden in Odoo, null here. The later int(rec_id) and
 * consteq also reject a state that does not coerce; the port folds those into
 * null as well.
 */
export function parseOutlookOauthState(raw: string | null | undefined): OutlookOauthState | null {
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
 * CSRF guard of _get_outlook_record (controllers/main.py:86-88): an empty token
 * or one that differs from the record's token is rejected.
 */
export function isValidOutlookCsrfToken(
  received: string | null | undefined,
  expected: string,
): boolean {
  if (!received) return false;
  return constantTimeEquals(received, expected);
}

export interface OutlookRedirectInput {
  readonly modelName: string;
  readonly recordId: number;
  readonly outgoingMailServerId: number | false | null;
  readonly isAdmin: boolean;
  readonly userId: number;
}

/**
 * _get_redirect_url (controllers/main.py:129-142): back to the record form for
 * an admin editing a standard server, otherwise to the user preferences.
 */
export function computeOutlookRedirectUrl(input: OutlookRedirectInput): string {
  const isStandardServer =
    input.modelName === 'ir.mail_server' && input.recordId === input.outgoingMailServerId;
  if (!isStandardServer && input.isAdmin) return `/odoo/${input.modelName}/${input.recordId}`;
  return `/odoo/my-preferences/${input.userId}`;
}

export interface OutlookEmailCheckInput {
  readonly modelName: string;
  readonly ownerUserId: number | false | null;
  readonly isAdmin: boolean;
  readonly email: string | null;
  readonly serverEmail: string | null;
  /** email_normalize(extracted email); normalization is Odoo core. */
  readonly normalizedEmail: string | null;
  /** email_normalize(record[record._email_field]). */
  readonly normalizedServerEmail: string | null;
}

/**
 * _check_email_and_redirect_to_outlook_record guard (controllers/main.py:92-119):
 * for an outgoing server owned by a user, or for a non-admin, the Outlook
 * login email must match the server email; the mismatch message is returned,
 * null means the check passed or does not apply.
 */
export function checkOutlookEmailMatch(input: OutlookEmailCheckInput): string | null {
  const applies =
    input.modelName === 'ir.mail_server' && (Boolean(input.ownerUserId) || !input.isAdmin);
  if (!applies) return null;
  if (!input.normalizedEmail || input.normalizedEmail !== input.normalizedServerEmail) {
    return (
      `Oops, you're creating an authorization to send from ${pythonStr(input.email)} ` +
      `but your address is ${pythonStr(input.serverEmail)}. Make sure your addresses match!`
    );
  }
  return null;
}

/**
 * Decode the JWT payload (id_token middle part) as Odoo does
 * (controllers/main.py:105-108): base64url-like padding then JSON.
 * Returns the parsed object or null on failure.
 */
export function decodeIdTokenPayload(idToken: string): Record<string, unknown> | null {
  try {
    const parts = idToken.split('.');
    const raw = parts[1];
    if (!raw) return null;
    const padded = raw + '='.repeat((4 - (raw.length % 4)) % 4);
    const decoded = Buffer.from(padded.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString(
      'utf8',
    );
    const parsed = JSON.parse(decoded) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Extract the email from an Outlook id_token payload (controllers/main.py:108). */
export function extractEmailFromIdToken(idToken: string): string | null {
  const payload = decodeIdTokenPayload(idToken);
  const email = payload?.email;
  return typeof email === 'string' ? email : null;
}

export interface OutlookCallbackTokens {
  readonly accessToken: string;
  readonly expiration: number;
  readonly refreshToken: string;
}

export interface OutlookTokenStoragePlan {
  readonly active: true;
  readonly microsoft_outlook_access_token: string;
  readonly microsoft_outlook_access_token_expiration: number;
  readonly microsoft_outlook_refresh_token: string;
}

/**
 * The successful callback write (controllers/main.py:121-127): activate the
 * server and store both tokens and the expiration.
 */
export function planOutlookTokenStorage(tokens: OutlookCallbackTokens): OutlookTokenStoragePlan {
  return {
    active: true,
    microsoft_outlook_access_token: tokens.accessToken,
    microsoft_outlook_access_token_expiration: tokens.expiration,
    microsoft_outlook_refresh_token: tokens.refreshToken,
  };
}
