// Pure port of website_cf_turnstile's ir.http decisions
// (odoo-old/addons/website_cf_turnstile/models/ir_http.py). The HTTP request,
// ORM lookups, logging and exception raising stay with the caller.

import { TURNSTILE_SITE_KEY_SESSION_KEY } from './turnstile-settings';

/** Cloudflare siteverify endpoint (ir_http.py:72). */
export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** requests.post(..., timeout=3.05) (ir_http.py:76). */
export const TURNSTILE_VERIFY_TIMEOUT_SECONDS = 3.05;

/** Request parameter the widget submits (ir_http.py:35, turnstile.xml:11). */
export const TURNSTILE_TOKEN_PARAM = 'turnstile_captcha';

/**
 * Every result _verify_turnstile_token can return (ir_http.py:56-65).
 * `internal-error` is documented but the code maps it to `timeout`.
 */
export type TurnstileVerifyResult =
  | 'is_human'
  | 'is_bot'
  | 'no_secret'
  | 'wrong_action'
  | 'wrong_token'
  | 'wrong_secret'
  | 'timeout'
  | 'bad_request';

/** The JSON body of a Cloudflare siteverify response. */
export interface TurnstileVerifyResponse {
  readonly success: boolean;
  readonly action?: string;
  readonly 'error-codes'?: readonly string[];
}

export interface TurnstileVerifyPayloadInput {
  readonly secret: string;
  readonly token?: string | null;
  readonly remoteIp?: string | null;
}

/**
 * The form body of the siteverify POST (ir_http.py:72-76). Odoo's `requests`
 * drops None values and encodes a missing token as `False`; here a missing
 * token is the empty string and a null remote IP is omitted.
 */
export function buildTurnstileVerifyPayload(
  input: TurnstileVerifyPayloadInput,
): Record<string, string> {
  const payload: Record<string, string> = {
    secret: input.secret,
    response: input.token ?? '',
  };
  if (input.remoteIp != null) {
    payload.remoteip = input.remoteIp;
  }
  return payload;
}

/**
 * The decision after the siteverify call (ir_http.py:77-104):
 * - a successful response with a mismatching action is `wrong_action`;
 * - a successful response is `is_human`; an empty response action is not
 *   compared (Odoo's `res_action` is falsy), while a missing `action` key is
 *   `bad_request` because Odoo's KeyError is caught by its broad handler;
 * - otherwise the first known `error-codes` entry wins, and an unknown or
 *   absent code is `is_bot`.
 */
export function interpretTurnstileResponse(
  result: TurnstileVerifyResponse,
  action?: string | null,
): TurnstileVerifyResult {
  if (result.success) {
    if (action) {
      if (!('action' in result)) {
        return 'bad_request';
      }
      if (result.action && result.action !== action) {
        return 'wrong_action';
      }
    }
    return 'is_human';
  }
  for (const error of result['error-codes'] ?? []) {
    if (error === 'missing-input-secret' || error === 'invalid-input-secret') {
      return 'wrong_secret';
    }
    if (error === 'missing-input-response' || error === 'invalid-input-response') {
      return 'wrong_token';
    }
    if (error === 'timeout-or-duplicate' || error === 'internal-error') {
      return 'timeout';
    }
    if (error === 'bad-request') {
      return 'bad_request';
    }
  }
  return 'is_bot';
}

/** The two request failures Odoo distinguishes (ir_http.py:80-85). */
export type TurnstileRequestFailure = 'timeout' | 'other';

/** A timeout is `timeout`; every other request or decoding error is `bad_request`. */
export function turnstileResultForRequestFailure(
  failure: TurnstileRequestFailure,
): TurnstileVerifyResult {
  return failure === 'timeout' ? 'timeout' : 'bad_request';
}

/** What came back from the caller's HTTP call. */
export type TurnstileVerifyOutcome =
  | { readonly kind: 'response'; readonly result: TurnstileVerifyResponse }
  | { readonly kind: 'failure'; readonly failure: TurnstileRequestFailure };

export interface TurnstileResultInput {
  readonly secret?: string | null;
  readonly action?: string | null;
  readonly outcome: TurnstileVerifyOutcome;
}

/**
 * The whole _verify_turnstile_token decision without the HTTP call: no
 * secret means `no_secret` before any request (ir_http.py:68-70); otherwise
 * the request outcome decides.
 */
export function decideTurnstileResult(input: TurnstileResultInput): TurnstileVerifyResult {
  if (!input.secret) {
    return 'no_secret';
  }
  if (input.outcome.kind === 'failure') {
    return turnstileResultForRequestFailure(input.outcome.failure);
  }
  return interpretTurnstileResponse(input.outcome.result, input.action);
}

export interface TurnstileVerificationFailure {
  readonly result: Exclude<TurnstileVerifyResult, 'is_human' | 'no_secret'>;
  /** `validation` is a ValidationError, `user` a UserError in Odoo. */
  readonly level: 'validation' | 'user';
  /** English msgid; the caller translates it. */
  readonly message: string;
}

/** The English msgids raised by _verify_request_recaptcha_token (ir_http.py:40-48). */
export const TURNSTILE_ERROR_MESSAGES = {
  wrong_secret: 'The Cloudflare turnstile private key is invalid.',
  wrong_token: 'The CloudFlare human validation failed.',
  timeout: 'Your request has timed out, please retry.',
  bad_request: 'The request is invalid or malformed.',
  suspicious: 'Suspicious activity detected by Turnstile CAPTCHA.',
} as const;

/**
 * _verify_request_recaptcha_token's mapping (ir_http.py:37-48): null for the
 * accepted results, otherwise the exception level and message. The `_()`
 * translation and the actual raise are the caller's.
 */
export function getTurnstileVerificationFailure(
  result: TurnstileVerifyResult,
): TurnstileVerificationFailure | null {
  switch (result) {
    case 'is_human':
    case 'no_secret':
      return null;
    case 'wrong_secret':
      return { result, level: 'validation', message: TURNSTILE_ERROR_MESSAGES.wrong_secret };
    case 'wrong_token':
      return { result, level: 'validation', message: TURNSTILE_ERROR_MESSAGES.wrong_token };
    case 'timeout':
      return { result, level: 'user', message: TURNSTILE_ERROR_MESSAGES.timeout };
    case 'bad_request':
      return { result, level: 'user', message: TURNSTILE_ERROR_MESSAGES.bad_request };
    default:
      // wrong_action and is_bot (the `else` branch, ir_http.py:47-48).
      return { result, level: 'user', message: TURNSTILE_ERROR_MESSAGES.suspicious };
  }
}

/**
 * get_frontend_session_info (ir_http.py:17-25): add the public site key to
 * the session info only when it is set, keeping every other key.
 */
export function withTurnstileSiteKey<T extends Record<string, unknown>>(
  sessionInfo: T,
  siteKey?: string | null,
): T & { turnstile_site_key?: string } {
  if (!siteKey) {
    return { ...sessionInfo };
  }
  return { ...sessionInfo, [TURNSTILE_SITE_KEY_SESSION_KEY]: siteKey };
}

export interface TurnstileParams {
  readonly token: string | null;
  readonly params: Record<string, unknown>;
}

/**
 * request.params.pop('turnstile_captcha', False) (ir_http.py:35): the token
 * and the remaining parameters, without mutating the input.
 */
export function takeTurnstileToken(params: Readonly<Record<string, unknown>>): TurnstileParams {
  const { [TURNSTILE_TOKEN_PARAM]: token, ...rest } = params;
  return { token: typeof token === 'string' ? token : null, params: rest };
}
