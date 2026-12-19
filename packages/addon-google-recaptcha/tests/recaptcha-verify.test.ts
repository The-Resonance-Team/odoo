import { describe, expect, test } from 'bun:test';

import {
  buildRecaptchaVerifyPayload,
  classifyRecaptchaResponse,
  classifyRecaptchaVerifyOutcome,
  verifyRecaptchaToken,
} from '../index';
import type { RecaptchaVerifyPayload, RecaptchaVerifyTransport } from '../index';

// Expected values transcribed from ir_http.py:62-120 (pinned Odoo 20
// checkout 67611077d3ee).

const response = (body: unknown): RecaptchaVerifyTransport => ({
  kind: 'response',
  body: JSON.stringify(body),
});

describe('buildRecaptchaVerifyPayload', () => {
  test('carries the secret, token and remote address', () => {
    expect(buildRecaptchaVerifyPayload('secret', 'token', '127.0.0.1')).toEqual({
      secret: 'secret',
      response: 'token',
      remoteip: '127.0.0.1',
    });
    expect(buildRecaptchaVerifyPayload('secret', undefined, undefined)).toEqual({
      secret: 'secret',
      response: null,
      remoteip: null,
    });
  });
});

describe('verifyRecaptchaToken', () => {
  test('no private key is no_secret and never calls the transport', () => {
    let called = false;
    const result = verifyRecaptchaToken({ privateKey: '' }, () => {
      called = true;
      return { kind: 'failure' };
    });
    expect(result).toBe('no_secret');
    expect(called).toBe(false);
    expect(verifyRecaptchaToken({}, () => ({ kind: 'failure' }))).toBe('no_secret');
  });

  test('a trusted response is is_human and receives the payload', () => {
    let payload: RecaptchaVerifyPayload = { secret: '', response: null, remoteip: null };
    const result = verifyRecaptchaToken(
      { privateKey: 'secret', token: 'token', ipAddr: '10.0.0.1', action: 'login' },
      (sent) => {
        payload = sent;
        return response({ success: true, score: 0.9, action: 'login' });
      },
    );
    expect(result).toBe('is_human');
    expect(payload).toEqual({ secret: 'secret', response: 'token', remoteip: '10.0.0.1' });
  });

  test('the configured minimum score is used, defaulting to 0.7', () => {
    const call = () => response({ success: true, score: 0.5 });
    expect(verifyRecaptchaToken({ privateKey: 's' }, call)).toBe('is_bot');
    expect(verifyRecaptchaToken({ privateKey: 's', minScore: 0.3 }, call)).toBe('is_human');
    expect(verifyRecaptchaToken({ privateKey: 's', minScore: 0 }, call)).toBe('is_human');
  });
});

describe('classifyRecaptchaResponse', () => {
  test('score below the minimum is is_bot', () => {
    expect(classifyRecaptchaResponse({ success: true, score: 0.3 })).toBe('is_bot');
    expect(classifyRecaptchaResponse({ success: true, score: 0.69 }, { minScore: 0.7 })).toBe(
      'is_bot',
    );
  });

  test('score equal to the minimum passes the strict comparison', () => {
    expect(classifyRecaptchaResponse({ success: true, score: 0.7 })).toBe('is_human');
  });

  test('a missing score is Python False, below a positive minimum', () => {
    expect(classifyRecaptchaResponse({ success: true })).toBe('is_bot');
    expect(classifyRecaptchaResponse({ success: true }, { minScore: 0 })).toBe('is_human');
  });

  test('a non-numeric score raises TypeError like Python', () => {
    expect(() => classifyRecaptchaResponse({ success: true, score: null })).toThrow(TypeError);
    expect(() => classifyRecaptchaResponse({ success: true, score: '0.5' })).toThrow(TypeError);
  });

  test('a mismatched action is wrong_action', () => {
    expect(
      classifyRecaptchaResponse(
        { success: true, score: 0.9, action: 'signup' },
        { action: 'login' },
      ),
    ).toBe('wrong_action');
  });

  test('a missing action key is bad_request when an action is expected', () => {
    expect(classifyRecaptchaResponse({ success: true, score: 0.9 }, { action: 'login' })).toBe(
      'bad_request',
    );
  });

  test('without an expected action the response action is not read', () => {
    expect(classifyRecaptchaResponse({ success: true, score: 0.9 })).toBe('is_human');
    expect(classifyRecaptchaResponse({ success: true, score: 0.9, action: 'x' })).toBe('is_human');
  });

  test('each Google error code maps like Odoo', () => {
    const result = (codes: string[]) =>
      classifyRecaptchaResponse({ success: false, 'error-codes': codes });
    expect(result(['missing-input-secret'])).toBe('wrong_secret');
    expect(result(['invalid-input-secret'])).toBe('wrong_secret');
    expect(result(['missing-input-response'])).toBe('wrong_token');
    expect(result(['invalid-input-response'])).toBe('wrong_token');
    expect(result(['timeout-or-duplicate'])).toBe('timeout');
    expect(result(['bad-request'])).toBe('bad_request');
    expect(result(['unknown-code'])).toBe('is_bot');
    expect(result([])).toBe('is_bot');
  });

  test('the first listed error code wins', () => {
    expect(
      classifyRecaptchaResponse({
        success: false,
        'error-codes': ['bad-request', 'invalid-input-secret'],
      }),
    ).toBe('bad_request');
    expect(
      classifyRecaptchaResponse({
        success: false,
        'error-codes': ['invalid-input-response', 'bad-request'],
      }),
    ).toBe('wrong_token');
  });

  test('no error codes at all is is_bot', () => {
    expect(classifyRecaptchaResponse({ success: false })).toBe('is_bot');
  });

  test('a missing success key is bad_request', () => {
    expect(classifyRecaptchaResponse({})).toBe('bad_request');
    expect(classifyRecaptchaResponse(null)).toBe('bad_request');
    expect(classifyRecaptchaResponse([])).toBe('bad_request');
  });
});

describe('classifyRecaptchaVerifyOutcome', () => {
  test('a timeout is timeout and any other failure is bad_request', () => {
    expect(classifyRecaptchaVerifyOutcome({ kind: 'timeout' })).toBe('timeout');
    expect(classifyRecaptchaVerifyOutcome({ kind: 'failure' })).toBe('bad_request');
  });

  test('a malformed body is bad_request', () => {
    expect(classifyRecaptchaVerifyOutcome({ kind: 'response', body: 'not json' })).toBe(
      'bad_request',
    );
  });

  test('a valid body is classified', () => {
    expect(classifyRecaptchaVerifyOutcome(response({ success: true, score: 0.9 }))).toBe(
      'is_human',
    );
  });
});
