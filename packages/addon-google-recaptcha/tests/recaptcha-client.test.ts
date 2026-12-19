import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_RECAPTCHA_ACTION,
  RECAPTCHA_DISABLED_MESSAGE,
  RECAPTCHA_INVALID_SITE_KEY_MESSAGE,
  RECAPTCHA_TOKEN_INPUT_NAME,
  buildRecaptchaScriptUrl,
  isRecaptchaClientEnabled,
  planRecaptchaFormSubmit,
  resolveRecaptchaAction,
  resolveRecaptchaToken,
} from '../index';

// Expected values transcribed from recaptcha.js and recaptcha_form.js
// (pinned Odoo 20 checkout 67611077d3ee).

describe('isRecaptchaClientEnabled', () => {
  test('only a configured public key loads the library', () => {
    expect(isRecaptchaClientEnabled('site-key')).toBe(true);
    expect(isRecaptchaClientEnabled('')).toBe(false);
    expect(isRecaptchaClientEnabled(undefined)).toBe(false);
    expect(isRecaptchaClientEnabled(null)).toBe(false);
  });
});

describe('buildRecaptchaScriptUrl', () => {
  test('encodes the public key in the render parameter', () => {
    expect(buildRecaptchaScriptUrl('abc')).toBe(
      'https://www.recaptcha.net/recaptcha/api.js?render=abc',
    );
    expect(buildRecaptchaScriptUrl('a b+c/d')).toBe(
      'https://www.recaptcha.net/recaptcha/api.js?render=a%20b%2Bc%2Fd',
    );
  });
});

describe('resolveRecaptchaToken', () => {
  test('without a public key it returns the disabled message', async () => {
    let called = false;
    const result = await resolveRecaptchaToken(undefined, async () => {
      called = true;
      return 'token';
    });
    expect(result).toEqual({ kind: 'message', message: RECAPTCHA_DISABLED_MESSAGE });
    expect(called).toBe(false);
  });

  test('a successful execute returns the token', async () => {
    expect(await resolveRecaptchaToken('key', async () => 'token')).toEqual({
      kind: 'token',
      token: 'token',
    });
  });

  test('a rejected execute returns the invalid site key error', async () => {
    expect(
      await resolveRecaptchaToken('key', async () => {
        throw new Error('invalid');
      }),
    ).toEqual({ kind: 'error', error: RECAPTCHA_INVALID_SITE_KEY_MESSAGE });
  });
});

describe('resolveRecaptchaAction', () => {
  test('the form dataset wins with a generic fallback', () => {
    expect(resolveRecaptchaAction('login')).toBe('login');
    expect(resolveRecaptchaAction('')).toBe('generic');
    expect(resolveRecaptchaAction(undefined)).toBe('generic');
    expect(resolveRecaptchaAction(null)).toBe('generic');
    expect(DEFAULT_RECAPTCHA_ACTION).toBe('generic');
  });
});

describe('planRecaptchaFormSubmit', () => {
  test('an existing token input stops the interaction', () => {
    expect(planRecaptchaFormSubmit({ hasTokenInput: true, token: 'token' })).toEqual({
      preventDefault: false,
      submit: false,
      tokenInput: null,
    });
  });

  test('a token is injected as a hidden input before submitting', () => {
    expect(planRecaptchaFormSubmit({ hasTokenInput: false, token: 'token' })).toEqual({
      preventDefault: true,
      submit: true,
      tokenInput: { name: RECAPTCHA_TOKEN_INPUT_NAME, type: 'hidden', value: 'token' },
    });
    expect(RECAPTCHA_TOKEN_INPUT_NAME).toBe('recaptcha_token_response');
  });

  test('no token still prevents and submits, without an undefined input', () => {
    for (const token of [undefined, null, '']) {
      expect(planRecaptchaFormSubmit({ hasTokenInput: false, token })).toEqual({
        preventDefault: true,
        submit: true,
        tokenInput: null,
      });
    }
  });
});
