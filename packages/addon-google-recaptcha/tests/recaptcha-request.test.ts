import { describe, expect, test } from 'bun:test';

import {
  RECAPTCHA_TOKEN_PARAM,
  planRecaptchaRequestCheck,
  takeRecaptchaToken,
  type RecaptchaRequestOutcome,
} from '../index';

// Expected values transcribed from ir_http.py:35-60 (pinned Odoo 20
// checkout 67611077d3ee).

describe('takeRecaptchaToken', () => {
  test('pops the token and leaves the other parameters', () => {
    const params: Record<string, unknown> = {
      csrf_token: 'csrf',
      [RECAPTCHA_TOKEN_PARAM]: 'token',
    };
    expect(takeRecaptchaToken(params)).toBe('token');
    expect(params).toEqual({ csrf_token: 'csrf' });
  });

  test('an absent token is False, like dict.pop(key, False)', () => {
    expect(takeRecaptchaToken({})).toBe(false);
    expect(RECAPTCHA_TOKEN_PARAM).toBe('recaptcha_token_response');
  });
});

describe('planRecaptchaRequestCheck', () => {
  test('a disabled setting skips the check whatever the result', () => {
    expect(planRecaptchaRequestCheck(false, 'is_bot')).toEqual({ kind: 'skipped' });
    expect(planRecaptchaRequestCheck(undefined, 'is_human')).toEqual({
      kind: 'accepted',
      result: 'is_human',
    });
  });

  test('is_human and no_secret pass', () => {
    expect(planRecaptchaRequestCheck(true, 'is_human')).toEqual({
      kind: 'accepted',
      result: 'is_human',
    });
    expect(planRecaptchaRequestCheck(true, 'no_secret')).toEqual({
      kind: 'accepted',
      result: 'no_secret',
    });
  });

  test('each remaining result maps to the Odoo exception and message', () => {
    expect(planRecaptchaRequestCheck(true, 'wrong_secret')).toEqual({
      kind: 'rejected',
      errorType: 'validation',
      message: 'The reCaptcha private key is invalid.',
    });
    expect(planRecaptchaRequestCheck(true, 'wrong_token')).toEqual({
      kind: 'rejected',
      errorType: 'validation',
      message: 'The reCaptcha token is invalid.',
    });
    expect(planRecaptchaRequestCheck(true, 'timeout')).toEqual({
      kind: 'rejected',
      errorType: 'user',
      message: 'Your request has timed out, please retry.',
    });
    expect(planRecaptchaRequestCheck(true, 'bad_request')).toEqual({
      kind: 'rejected',
      errorType: 'user',
      message: 'The request is invalid or malformed.',
    });
    const suspicious: RecaptchaRequestOutcome = {
      kind: 'rejected',
      errorType: 'user',
      message: 'Suspicious activity detected by google reCAPTCHA.',
    };
    expect(planRecaptchaRequestCheck(true, 'is_bot')).toEqual(suspicious);
    expect(planRecaptchaRequestCheck(true, 'wrong_action')).toEqual(suspicious);
  });
});
