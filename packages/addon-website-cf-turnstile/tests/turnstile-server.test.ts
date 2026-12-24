import { describe, expect, test } from 'bun:test';

import {
  TURNSTILE_ERROR_MESSAGES,
  TURNSTILE_TOKEN_PARAM,
  TURNSTILE_VERIFY_TIMEOUT_SECONDS,
  TURNSTILE_VERIFY_URL,
  type TurnstileVerifyResult,
  buildTurnstileVerifyPayload,
  decideTurnstileResult,
  getTurnstileVerificationFailure,
  interpretTurnstileResponse,
  takeTurnstileToken,
  turnstileResultForRequestFailure,
  withTurnstileSiteKey,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_cf_turnstile/models/ir_http.py
//   get_frontend_session_info :17-25, _verify_request_recaptcha_token :28-48,
//   _verify_turnstile_token :51-104.
// The addon ships no Python test module; the expectations below are
// transcribed from the source and its branches.

describe('interpretTurnstileResponse', () => {
  test('a successful response without an expected action is human', () => {
    expect(interpretTurnstileResponse({ success: true })).toBe('is_human');
  });

  test('a matching action is human', () => {
    expect(
      interpretTurnstileResponse({ success: true, action: 'website_form' }, 'website_form'),
    ).toBe('is_human');
  });

  test('a mismatching action is wrong_action', () => {
    expect(interpretTurnstileResponse({ success: true, action: 'login' }, 'website_form')).toBe(
      'wrong_action',
    );
  });

  test('an empty response action is not compared, as Odoo res_action is falsy', () => {
    expect(interpretTurnstileResponse({ success: true, action: '' }, 'website_form')).toBe(
      'is_human',
    );
  });

  test('a missing action key while an action is expected is bad_request', () => {
    // Odoo indexes result['action'] and its broad except returns bad_request.
    expect(interpretTurnstileResponse({ success: true }, 'website_form')).toBe('bad_request');
  });

  test('an empty expected action is not compared', () => {
    expect(interpretTurnstileResponse({ success: true, action: 'login' }, '')).toBe('is_human');
  });

  test('the first known error code wins', () => {
    expect(
      interpretTurnstileResponse({
        success: false,
        'error-codes': ['bad-request', 'invalid-input-secret'],
      }),
    ).toBe('bad_request');
  });

  const errorCases: Array<[string, TurnstileVerifyResult]> = [
    ['missing-input-secret', 'wrong_secret'],
    ['invalid-input-secret', 'wrong_secret'],
    ['missing-input-response', 'wrong_token'],
    ['invalid-input-response', 'wrong_token'],
    ['timeout-or-duplicate', 'timeout'],
    ['internal-error', 'timeout'],
    ['bad-request', 'bad_request'],
  ];
  for (const [code, expected] of errorCases) {
    test(`error code ${code} is ${expected}`, () => {
      expect(interpretTurnstileResponse({ success: false, 'error-codes': [code] })).toBe(expected);
    });
  }

  test('an unknown error code is a bot', () => {
    expect(interpretTurnstileResponse({ success: false, 'error-codes': ['unknown'] })).toBe(
      'is_bot',
    );
  });

  test('a failed response without error codes is a bot', () => {
    expect(interpretTurnstileResponse({ success: false })).toBe('is_bot');
  });
});

describe('decideTurnstileResult', () => {
  test('no secret short-circuits before the request', () => {
    expect(
      decideTurnstileResult({
        secret: '',
        outcome: { kind: 'response', result: { success: true } },
      }),
    ).toBe('no_secret');
  });

  test('a timeout failure is timeout', () => {
    expect(
      decideTurnstileResult({
        secret: 'secret',
        outcome: { kind: 'failure', failure: 'timeout' },
      }),
    ).toBe('timeout');
  });

  test('any other failure is bad_request', () => {
    expect(
      decideTurnstileResult({
        secret: 'secret',
        outcome: { kind: 'failure', failure: 'other' },
      }),
    ).toBe('bad_request');
  });

  test('a response is interpreted with the expected action', () => {
    expect(
      decideTurnstileResult({
        secret: 'secret',
        action: 'website_form',
        outcome: {
          kind: 'response',
          result: { success: true, action: 'website_form' },
        },
      }),
    ).toBe('is_human');
  });

  test('request failures map to timeout or bad_request', () => {
    expect(turnstileResultForRequestFailure('timeout')).toBe('timeout');
    expect(turnstileResultForRequestFailure('other')).toBe('bad_request');
  });
});

describe('getTurnstileVerificationFailure', () => {
  test('accepted results raise nothing', () => {
    expect(getTurnstileVerificationFailure('is_human')).toBeNull();
    expect(getTurnstileVerificationFailure('no_secret')).toBeNull();
  });

  test('a wrong secret is a validation error', () => {
    expect(getTurnstileVerificationFailure('wrong_secret')).toEqual({
      result: 'wrong_secret',
      level: 'validation',
      message: 'The Cloudflare turnstile private key is invalid.',
    });
  });

  test('a wrong token is a validation error', () => {
    expect(getTurnstileVerificationFailure('wrong_token')).toEqual({
      result: 'wrong_token',
      level: 'validation',
      message: 'The CloudFlare human validation failed.',
    });
  });

  test('a timeout is a user error', () => {
    expect(getTurnstileVerificationFailure('timeout')).toEqual({
      result: 'timeout',
      level: 'user',
      message: 'Your request has timed out, please retry.',
    });
  });

  test('a bad request is a user error', () => {
    expect(getTurnstileVerificationFailure('bad_request')).toEqual({
      result: 'bad_request',
      level: 'user',
      message: 'The request is invalid or malformed.',
    });
  });

  test('wrong_action and is_bot are suspicious activity', () => {
    expect(getTurnstileVerificationFailure('wrong_action')).toEqual({
      result: 'wrong_action',
      level: 'user',
      message: TURNSTILE_ERROR_MESSAGES.suspicious,
    });
    expect(getTurnstileVerificationFailure('is_bot')).toEqual({
      result: 'is_bot',
      level: 'user',
      message: TURNSTILE_ERROR_MESSAGES.suspicious,
    });
  });
});

describe('buildTurnstileVerifyPayload', () => {
  test('the secret, token and remote IP are sent', () => {
    expect(
      buildTurnstileVerifyPayload({ secret: 's', token: 't', remoteIp: '203.0.113.7' }),
    ).toEqual({ secret: 's', response: 't', remoteip: '203.0.113.7' });
  });

  test('a missing token is the empty string and a null IP is omitted', () => {
    expect(buildTurnstileVerifyPayload({ secret: 's' })).toEqual({
      secret: 's',
      response: '',
    });
    expect(buildTurnstileVerifyPayload({ secret: 's', token: null, remoteIp: null })).toEqual({
      secret: 's',
      response: '',
    });
  });
});

describe('withTurnstileSiteKey', () => {
  test('the site key is added and the session info is kept', () => {
    expect(withTurnstileSiteKey({ uid: 2, is_public: false }, 'site')).toEqual({
      uid: 2,
      is_public: false,
      turnstile_site_key: 'site',
    });
  });

  test('no site key leaves the session info unchanged', () => {
    expect(withTurnstileSiteKey({ uid: 2 }, '')).toEqual({ uid: 2 });
    expect(withTurnstileSiteKey({ uid: 2 }, null)).toEqual({ uid: 2 });
  });

  test('an existing value is replaced', () => {
    expect(withTurnstileSiteKey({ turnstile_site_key: 'old' }, 'new')).toEqual({
      turnstile_site_key: 'new',
    });
  });
});

describe('takeTurnstileToken', () => {
  test('the token is removed and returned with the remaining params', () => {
    expect(takeTurnstileToken({ turnstile_captcha: 'abc', name: 'x' })).toEqual({
      token: 'abc',
      params: { name: 'x' },
    });
  });

  test('a missing token is null and the params are kept', () => {
    expect(takeTurnstileToken({ name: 'x' })).toEqual({
      token: null,
      params: { name: 'x' },
    });
  });

  test('the input is not mutated', () => {
    const params = { turnstile_captcha: 'abc' };
    takeTurnstileToken(params);
    expect(params).toEqual({ turnstile_captcha: 'abc' });
  });
});

describe('verify constants', () => {
  test('the endpoint, timeout and token parameter are the Odoo values', () => {
    expect(TURNSTILE_VERIFY_URL).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect(TURNSTILE_VERIFY_TIMEOUT_SECONDS).toBe(3.05);
    expect(TURNSTILE_TOKEN_PARAM).toBe('turnstile_captcha');
  });
});
