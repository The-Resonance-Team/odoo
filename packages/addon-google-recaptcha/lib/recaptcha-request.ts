// The pure part of ir.http._verify_request_recaptcha_token: popping the
// posted token and turning a verification result into what the request should
// do. Source: odoo-old/addons/google_recaptcha/models/ir_http.py (pinned
// 67611077d3ee), lines 35-60. Raising the HTTP exception and reading the
// request are the caller's.

import type { RecaptchaVerificationResult } from './recaptcha-verify';
import { resolveRecaptchaEnabled } from './recaptcha-config';

/** The form field the frontend posts the token in (recaptcha_form.js:42). */
export const RECAPTCHA_TOKEN_PARAM = 'recaptcha_token_response';

/** What the request does after the check. */
export type RecaptchaRequestOutcome =
  | { readonly kind: 'skipped' }
  | { readonly kind: 'accepted'; readonly result: 'is_human' | 'no_secret' }
  | {
      readonly kind: 'rejected';
      readonly errorType: 'validation' | 'user';
      readonly message: string;
    };

/**
 * request.params.pop('recaptcha_token_response', False) (ir_http.py:47):
 * remove and return the posted token, False (here undefined) when absent.
 * Odoo only pops it once reCAPTCHA is enabled, so callers check first.
 */
export function takeRecaptchaToken(params: Record<string, unknown>): unknown {
  const token = RECAPTCHA_TOKEN_PARAM in params ? params[RECAPTCHA_TOKEN_PARAM] : false;
  delete params[RECAPTCHA_TOKEN_PARAM];
  return token;
}

/**
 * _verify_request_recaptcha_token (ir_http.py:42-60): a disabled setting
 * skips the check; 'is_human' and 'no_secret' pass; the remaining results map
 * to the Odoo exception type and English source message. 'is_bot' and
 * 'wrong_action' share the suspicious-activity message. Callers translate.
 */
export function planRecaptchaRequestCheck(
  enabled: boolean | null | undefined,
  result: RecaptchaVerificationResult,
): RecaptchaRequestOutcome {
  if (!resolveRecaptchaEnabled(enabled)) {
    return { kind: 'skipped' };
  }
  if (result === 'is_human' || result === 'no_secret') {
    return { kind: 'accepted', result };
  }
  switch (result) {
    case 'wrong_secret':
      return {
        kind: 'rejected',
        errorType: 'validation',
        message: 'The reCaptcha private key is invalid.',
      };
    case 'wrong_token':
      return {
        kind: 'rejected',
        errorType: 'validation',
        message: 'The reCaptcha token is invalid.',
      };
    case 'timeout':
      return {
        kind: 'rejected',
        errorType: 'user',
        message: 'Your request has timed out, please retry.',
      };
    case 'bad_request':
      return {
        kind: 'rejected',
        errorType: 'user',
        message: 'The request is invalid or malformed.',
      };
    default:
      return {
        kind: 'rejected',
        errorType: 'user',
        message: 'Suspicious activity detected by google reCAPTCHA.',
      };
  }
}
