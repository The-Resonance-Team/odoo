import { describe, expect, test } from 'bun:test';

import {
  GOOGLE_SETTINGS_FIELD,
  OAUTH_CALLBACK_PATH,
  buildOauthErrorUrl,
  buildOauthRedirectUri,
  buildOauthSuccessUrl,
  buildOauthUnknownErrorUrl,
  isOauthCallbackRejected,
  parseOauthState,
  planTokenStorage,
} from '../index';

// Source: odoo-old/addons/google_account/controllers/main.py :14-62.

describe('parseOauthState', () => {
  test('reads the service and the return URL', () => {
    expect(parseOauthState('{"s": "gmail", "f": "/my?foo=bar"}')).toEqual({
      service: 'gmail',
      urlReturn: '/my?foo=bar',
    });
  });

  test('defaults to an empty state', () => {
    expect(parseOauthState(undefined)).toEqual({ service: null, urlReturn: null });
    expect(parseOauthState('{}')).toEqual({ service: null, urlReturn: null });
  });

  test('a non-object state is an error, as state.get would be in Python', () => {
    expect(() => parseOauthState('[]')).toThrow();
  });
});

describe('isOauthCallbackRejected', () => {
  const state = (service: string | null, urlReturn: string | null) => ({ service, urlReturn });

  test('rejects a missing service', () => {
    expect(isOauthCallbackRejected(state(null, '/x'), { code: 'c' })).toBe(true);
  });

  test('rejects a code callback without a return URL', () => {
    expect(isOauthCallbackRejected(state('gmail', null), { code: 'c' })).toBe(true);
  });

  test('accepts a code callback with both', () => {
    expect(isOauthCallbackRejected(state('gmail', '/x'), { code: 'c' })).toBe(false);
  });

  test('does not reject an error callback without a code', () => {
    expect(isOauthCallbackRejected(state('gmail', null), { error: 'access_denied' })).toBe(false);
  });
});

describe('buildOauthRedirectUri', () => {
  test('strips the surrounding slashes of the request root', () => {
    expect(buildOauthRedirectUri('http://localhost:8069/', 'http://fallback')).toBe(
      `http://localhost:8069${OAUTH_CALLBACK_PATH}`,
    );
  });

  test('falls back to the user base URL when the root is empty', () => {
    expect(buildOauthRedirectUri('/', 'http://fallback')).toBe(
      `http://fallback${OAUTH_CALLBACK_PATH}`,
    );
    expect(buildOauthRedirectUri('', 'http://fallback')).toBe(
      `http://fallback${OAUTH_CALLBACK_PATH}`,
    );
  });
});

describe('callback redirects', () => {
  test('success adds auth_success=True', () => {
    expect(buildOauthSuccessUrl('/my?foo=bar&error=pay')).toBe(
      '/my?foo=bar&error=pay&auth_success=True',
    );
  });

  test('an error replaces the existing error value', () => {
    expect(buildOauthErrorUrl('/my?foo=bar&error=pay', 'access_denied')).toBe(
      '/my?foo=bar&error=access_denied',
    );
  });

  test('no code and no error reports Unknown_error', () => {
    expect(buildOauthUnknownErrorUrl('/my')).toBe('/my?error=Unknown_error');
  });
});

describe('planTokenStorage', () => {
  test('stores the tokens in the user settings field when present', () => {
    expect(GOOGLE_SETTINGS_FIELD).toBe('res_users_settings_id');
    expect(planTokenStorage('gmail', ['res_users_settings_id'])).toEqual({
      kind: 'store',
      field: 'res_users_settings_id',
    });
  });

  test('warns when the callback field is missing', () => {
    expect(planTokenStorage('gmail', [])).toEqual({
      kind: 'warn',
      message: 'No callback field for service <gmail>',
    });
  });
});
