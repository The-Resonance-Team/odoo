// Pure credential and enablement decisions of res.users in Odoo 20 auth_totp.
// Source: odoo-old/addons/auth_totp/models/res_users.py (pinned 67611077d3ee)
//
// ORM writes, the session token refresh, the rate-limit rows and the logger
// are the caller's.

import { decodeBase32 } from './base32';
import { TotpError } from './errors';
import { parsePythonInt } from './python-int';
import { normalizeTotpSecret } from './secret';
import { matchTotp } from './totp';

/** AccessDenied message for a wrong code (res_users.py:82). */
export const TOTP_INVALID_CODE_MESSAGE =
  'Verification failed, please double-check the 6-digit code';

/** AccessDenied message for a replayed code (res_users.py:86). */
export const TOTP_CODE_REUSE_MESSAGE = 'Verification failed, please use the latest 6-digit code';

/** The TOTP login page (res_users.py:50-55). */
export const TOTP_MFA_URL = '/web/login/totp';

/** Controller message for a token that is not an integer (controllers/home.py:55). */
export const TOTP_CODE_FORMAT_MESSAGE = 'Invalid authentication code format.';

/**
 * The token normalization shared by ir.http._check_identity
 * (models/ir_http.py:11-14) and the login controller
 * (controllers/home.py:47-50): whitespace is removed and the rest is parsed
 * as a decimal integer. Throws TotpError where Python int raises ValueError;
 * the controller renders TOTP_CODE_FORMAT_MESSAGE, ir.http lets it propagate.
 */
export function normalizeTotpToken(token: string): number {
  const parsed = parsePythonInt(token.replace(/\s/g, ''));
  if (parsed === null) {
    throw new TotpError('invalid-code-format', TOTP_CODE_FORMAT_MESSAGE);
  }
  return parsed;
}

/** The credential dict returned by a successful TOTP check (res_users.py:91-95). */
export interface TotpAuthResult {
  readonly uid: number;
  readonly auth_method: 'totp';
  readonly mfa: 'default';
}

export interface TotpCredentialInput {
  /** Stored base32 secret (sudo.totp_secret). */
  readonly secret: string;
  /** Parsed token (credentials['token']). */
  readonly token: number;
  /** Last accepted counter, 0/absent when never used. */
  readonly lastCounter?: number | null;
  /** Id of the authenticated user (self.env.user.id). */
  readonly uid: number;
  /** Current timestamp in seconds; defaults to the wall clock. */
  readonly now?: number;
}

export type TotpCredentialResult =
  | { readonly kind: 'success'; readonly counter: number; readonly auth: TotpAuthResult }
  | { readonly kind: 'invalid'; readonly message: string }
  | { readonly kind: 'reuse'; readonly message: string };

/**
 * _check_credentials for type 'totp' (res_users.py:74-96): the code must match
 * the secret within the TOTP window, and a counter at or below the last
 * accepted one is a replay. A last counter of 0 is falsy in Odoo and skips the
 * replay check. The rate limit calls around it are ported in rate-limit.ts.
 */
export function checkTotpCredentials(input: TotpCredentialInput): TotpCredentialResult {
  const counter = matchTotp(
    decodeBase32(input.secret),
    input.token,
    input.now === undefined ? {} : { t: input.now },
  );
  if (counter === null) {
    return { kind: 'invalid', message: TOTP_INVALID_CODE_MESSAGE };
  }
  if (input.lastCounter && counter <= input.lastCounter) {
    return { kind: 'reuse', message: TOTP_CODE_REUSE_MESSAGE };
  }
  return {
    kind: 'success',
    counter,
    auth: { uid: input.uid, auth_method: 'totp', mfa: 'default' },
  };
}

export interface TotpSettingInput {
  /** Typed secret, possibly lower-case or spaced. */
  readonly secret: string;
  readonly code: number;
  readonly totpEnabled: boolean;
  readonly isSelf: boolean;
  /** Current timestamp in seconds; defaults to the wall clock. */
  readonly now?: number;
}

export type TotpSettingResult =
  | { readonly kind: 'set'; readonly secret: string; readonly counter: number }
  | {
      readonly kind: 'rejected';
      readonly reason: 'already-enabled' | 'not-self' | 'invalid-code';
    };

/**
 * _totp_try_setting (res_users.py:98-118): refuse when 2FA is already on or
 * the target is not the current user, otherwise accept the first matching
 * counter for the normalized secret. A malformed secret raises TotpError, as
 * b32decode raises in Odoo.
 */
export function trySettingTotp(input: TotpSettingInput): TotpSettingResult {
  if (input.totpEnabled) {
    return { kind: 'rejected', reason: 'already-enabled' };
  }
  if (!input.isSelf) {
    return { kind: 'rejected', reason: 'not-self' };
  }
  const secret = normalizeTotpSecret(input.secret);
  const counter = matchTotp(
    decodeBase32(secret),
    input.code,
    input.now === undefined ? {} : { t: input.now },
  );
  if (counter === null) {
    return { kind: 'rejected', reason: 'invalid-code' };
  }
  return { kind: 'set', secret, counter };
}

export interface TotpEnabledInput {
  readonly secret?: string | null;
  /** env.su or env.user.has_group('base.group_erp_manager'). */
  readonly hasTotpAccess: boolean;
  /** Whether the record is the current user (u._origin == env.user). */
  readonly isSelf: boolean;
}

/**
 * _compute_totp_enabled (res_users.py:57-64): without access every other
 * record is forced to false, then each kept record is true only with a secret.
 */
export function computeTotpEnabled(input: TotpEnabledInput): boolean {
  if (!input.hasTotpAccess && !input.isSelf) {
    return false;
  }
  return Boolean(input.secret);
}

/**
 * _mfa_type (res_users.py:43-48): the base answer wins when it is not None,
 * otherwise 2FA enables 'totp'.
 */
export function computeMfaType(baseMfaType: string | null, totpEnabled: boolean): string | null {
  if (baseMfaType !== null) {
    return baseMfaType;
  }
  return totpEnabled ? 'totp' : null;
}

/**
 * _mfa_url (res_users.py:50-55): the base answer wins when it is not None,
 * otherwise the TOTP type uses its login page.
 */
export function computeMfaUrl(baseMfaUrl: string | null, mfaType: string | null): string | null {
  if (baseMfaUrl !== null) {
    return baseMfaUrl;
  }
  return mfaType === 'totp' ? TOTP_MFA_URL : null;
}

/** _rpc_api_keys_only (res_users.py:66-69): 2FA forbids password-based RPC. */
export function usesApiKeysOnly(totpEnabled: boolean, baseValue: boolean): boolean {
  return totpEnabled || baseValue;
}

/** _get_session_token_fields (res_users.py:71-72): the secret is part of the token. */
export function computeSessionTokenFields(baseFields: ReadonlySet<string>): Set<string> {
  return new Set([...baseFields, 'totp_secret']);
}

export interface TotpDisableAccessInput {
  readonly isSelf: boolean;
  /** env.user._is_admin(). */
  readonly isAdmin: boolean;
  /** env.su. */
  readonly isSuperuser: boolean;
}

/** action_totp_disable permission (res_users.py:154-159). */
export function canDisableTotp(input: TotpDisableAccessInput): boolean {
  return input.isSelf || input.isAdmin || input.isSuperuser;
}
