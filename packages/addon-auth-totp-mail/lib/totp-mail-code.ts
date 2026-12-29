// Pure ports of the auth_totp_mail code and key helpers.
// Source: odoo-old/addons/auth_totp_mail/models/res_users.py (pinned
// 67611077d3ee): _get_totp_mail_key :158-160, _get_totp_mail_code :162-179,
// _check_credentials :138-156, plus auth_totp's _totp_rate_limit :120-143.
// The expiration label (babel.dates.format_timedelta) is i18n and stays with
// the caller.

import { createHmac } from 'node:crypto';

import { TotpMailError } from './errors';
import { hotp, matchTotp, type TotpKey } from './hotp';
import { pyStrRepr } from './py-repr';

/** Scope Odoo signs the mail key with (res_users.py:160). */
export const TOTP_MAIL_CODE_SCOPE = 'auth_totp_mail-code';
/** The code is an HOTP counter of one hour (res_users.py:174-177). */
export const TOTP_MAIL_CODE_TIMESTEP = 3600;
/** Accepted fuzz window, one timestep each side (res_users.py:143). */
export const TOTP_MAIL_CODE_WINDOW = 3600;
/** The mail template says the code expires in one hour (res_users.py:165-167). */
export const TOTP_MAIL_CODE_EXPIRATION_SECONDS = 3600;
/** Placeholder returned when the caller may not see the code (:169-170). */
export const TOTP_MAIL_NO_CODE = '000000';
/** AccessDenied message on a wrong code (:146). */
export const TOTP_MAIL_CODE_ERROR = 'Verification failed, please double-check the 6-digit code';

/** Rate limits from auth_totp/models/res_users.py:24-27. */
export const TOTP_RATE_LIMITS = {
  send_email: [5, 3600],
  code_check: [5, 3600],
} as const;

export type TotpRateLimitType = keyof typeof TOTP_RATE_LIMITS;

export const TOTP_RATE_LIMIT_MESSAGES: Record<TotpRateLimitType, string> = {
  send_email:
    'You reached the limit of authentication mails sent for your account, please try again later.',
  code_check:
    'You reached the limit of code verifications for your account, please try again later.',
};

/**
 * _totp_rate_limit (:120-143) for the count decision: at or over the limit the
 * action is refused with the AccessDenied message; otherwise the caller logs
 * the attempt. Throws TotpMailError('rate-limit').
 */
export function checkTotpRateLimit(limitType: TotpRateLimitType, count: number): void {
  const [limit] = TOTP_RATE_LIMITS[limitType];
  if (count >= limit) {
    throw new TotpMailError('rate-limit', TOTP_RATE_LIMIT_MESSAGES[limitType]);
  }
}

/**
 * The inner tuple Odoo signs: (id, login, login_date) (:160).
 * `loginDateRepr` is Python's repr of the date (datetime.datetime(...)), or
 * null for Odoo False; the date value is an ORM field, so the caller formats it.
 */
export function totpMailKeyMessage(
  userId: number,
  login: string,
  loginDateRepr: string | null = null,
): string {
  return `(${userId}, ${pyStrRepr(login)}, ${loginDateRepr ?? 'False'})`;
}

/**
 * odoo.tools.misc.hmac (odoo/tools/misc.py:1797-1825): SHA-256 HMAC of
 * repr((scope, message)) keyed by database.secret, as a hexdigest.
 */
export function signDatabaseHmac(
  databaseSecret: string | Uint8Array,
  scope: string,
  messageRepr: string,
): string {
  const payload = `(${pyStrRepr(scope)}, ${messageRepr})`;
  return createHmac('sha256', databaseSecret).update(payload).digest('hex');
}

export interface TotpMailKeyInput {
  readonly databaseSecret: string | Uint8Array;
  readonly userId: number;
  readonly login: string;
  readonly loginDateRepr?: string | null;
}

/**
 * _get_totp_mail_key (:158-160): the hex HMAC, then .encode() for the HOTP key.
 * The port returns the text; HOTP reads its ASCII bytes as a string key.
 */
export function computeTotpMailKey(input: TotpMailKeyInput): string {
  const message = totpMailKeyMessage(input.userId, input.login, input.loginDateRepr ?? null);
  return signDatabaseHmac(input.databaseSecret, TOTP_MAIL_CODE_SCOPE, message);
}

/** The HOTP counter of a timestamp: int(timestamp / 3600) (:175). */
export function totpMailCounter(nowSeconds: number): number {
  return Math.floor(nowSeconds / TOTP_MAIL_CODE_TIMESTEP);
}

/** hotp(key, counter) as the zero-padded 6-digit string (:177-179). */
export function computeTotpMailCode(key: TotpKey, nowSeconds: number): string {
  return String(hotp(key, totpMailCounter(nowSeconds))).padStart(6, '0');
}

export interface TotpMailSession {
  readonly uid?: number | null;
  readonly preUid?: number | null;
}

export interface TotpMailCodeAccessInput {
  readonly su: boolean;
  readonly userId: number;
  readonly session?: TotpMailSession | null;
}

/**
 * The _get_totp_mail_code guard (:169): sudo, or a session still in the
 * pre-authentication phase for this very user.
 */
export function isTotpMailCodeAuthorized(input: TotpMailCodeAccessInput): boolean {
  if (input.su) {
    return true;
  }
  const session = input.session;
  return Boolean(session && !session.uid && session.preUid === input.userId);
}

export interface TotpMailCodeInput extends TotpMailKeyInput, TotpMailCodeAccessInput {
  readonly nowSeconds: number;
}

/**
 * _get_totp_mail_code (:162-179) for the code: the real code when authorized,
 * '000000' otherwise. The expiration label is the caller's.
 */
export function computeTotpMailCodeForUser(input: TotpMailCodeInput): string {
  if (!isTotpMailCodeAuthorized(input)) {
    return TOTP_MAIL_NO_CODE;
  }
  return computeTotpMailCode(computeTotpMailKey(input), input.nowSeconds);
}

/**
 * TOTP(key).match(token, window=3600, timestep=3600) (:143): the matched
 * counter or null.
 */
export function matchTotpMailCode(key: TotpKey, token: number, nowSeconds: number): number | null {
  return matchTotp(key, token, {
    t: nowSeconds,
    window: TOTP_MAIL_CODE_WINDOW,
    timestep: TOTP_MAIL_CODE_TIMESTEP,
  });
}

export interface TotpMailAuthInfo {
  readonly uid: number;
  readonly auth_method: 'totp_mail';
  readonly mfa: 'default';
}

/** The dict _check_credentials returns on success (:150-154). */
export function buildTotpMailAuthInfo(uid: number): TotpMailAuthInfo {
  return { uid, auth_method: 'totp_mail', mfa: 'default' };
}
