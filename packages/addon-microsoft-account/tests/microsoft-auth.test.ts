import { describe, expect, test } from 'bun:test';

import {
  buildUrlWithParams,
  computeAuthCallbackRedirect,
  computeMicrosoftRedirectUri,
  decodeAuthState,
  isInvalidAuthCallback,
  resolveMicrosoftBaseUrl,
} from '../index';

// Covers addons/microsoft_account/controllers/main.py (pinned 67611077d3ee).

describe('auth state (:17-21)', () => {
  test('an absent state decodes to an empty object', () => {
    expect(decodeAuthState()).toEqual({});
    expect(decodeAuthState(null)).toEqual({});
    expect(decodeAuthState('{}')).toEqual({});
  });

  test('service, from url, database and uuid survive the round trip', () => {
    expect(decodeAuthState('{"s":"calendar","f":"/web","d":"db","u":"uuid"}')).toEqual({
      s: 'calendar',
      f: '/web',
      d: 'db',
      u: 'uuid',
    });
  });

  test('invalid JSON throws like json.loads', () => {
    expect(() => decodeAuthState('')).toThrow();
    expect(() => decodeAuthState('not json')).toThrow();
  });

  test('a callback without a service is rejected', () => {
    expect(isInvalidAuthCallback({ state: {} })).toBe(true);
    expect(isInvalidAuthCallback({ state: { f: '/web' }, code: 'c' })).toBe(true);
  });

  test('a code without a return url is rejected', () => {
    expect(isInvalidAuthCallback({ state: { s: 'calendar' }, code: 'c' })).toBe(true);
    expect(isInvalidAuthCallback({ state: { s: 'calendar', f: '/web' }, code: 'c' })).toBe(false);
    expect(isInvalidAuthCallback({ state: { s: 'calendar' } })).toBe(false);
  });
});

describe('_build_url_w_params (:23-39)', () => {
  test('matches the docstring example with duplicate removal', () => {
    expect(buildUrlWithParams('/my?foo=bar&error=pay', { foo: 'bar2', alice: 'bob' })).toBe(
      '/my?foo=bar2&error=pay&alice=bob',
    );
  });

  test('matches the docstring example without duplicate removal', () => {
    expect(buildUrlWithParams('/my?foo=bar&error=pay', { foo: 'bar2', alice: 'bob' }, false)).toBe(
      '/my?foo=bar&foo=bar2&error=pay&alice=bob',
    );
  });

  test('a repeated source key keeps its first value when duplicates are removed', () => {
    expect(buildUrlWithParams('/x?a=1&a=2', {})).toBe('/x?a=1');
  });

  test('an existing key keeps its position and gets the new value', () => {
    expect(buildUrlWithParams('/x?b=1&a=2', { b: '9' })).toBe('/x?b=9&a=2');
  });

  test('an empty parameter set keeps the url', () => {
    expect(buildUrlWithParams('/web', {})).toBe('/web');
    expect(buildUrlWithParams('/x?a=1', {})).toBe('/x?a=1');
  });

  test('the fragment stays at the end', () => {
    expect(buildUrlWithParams('/web#top', { a: '1' })).toBe('/web?a=1#top');
  });

  test('query values are decoded then re-encoded', () => {
    expect(buildUrlWithParams('/x?q=a%20b%26c', {})).toBe('/x?q=a+b%26c');
    expect(buildUrlWithParams('/x?q=a+b', {})).toBe('/x?q=a+b');
  });
});

describe('callback redirect parameters (:41-54)', () => {
  test('a code reports success', () => {
    expect(computeAuthCallbackRedirect({ code: 'c' })).toEqual({ auth_success: 'True' });
  });

  test('a code wins over an error, like the if/elif order', () => {
    expect(computeAuthCallbackRedirect({ code: 'c', error: 'denied' })).toEqual({
      auth_success: 'True',
    });
  });

  test('the Microsoft error is forwarded', () => {
    expect(computeAuthCallbackRedirect({ error: 'access_denied' })).toEqual({
      error: 'access_denied',
    });
  });

  test('anything else is Unknown_error', () => {
    expect(computeAuthCallbackRedirect({})).toEqual({ error: 'Unknown_error' });
    expect(computeAuthCallbackRedirect({ code: '', error: '' })).toEqual({
      error: 'Unknown_error',
    });
  });
});

describe('base url and redirect uri (:42-46)', () => {
  test('the url root is stripped of slashes and falls back when empty', () => {
    expect(resolveMicrosoftBaseUrl('https://example.com/', 'https://user.example')).toBe(
      'https://example.com',
    );
    expect(resolveMicrosoftBaseUrl('/', 'https://user.example')).toBe('https://user.example');
    expect(resolveMicrosoftBaseUrl('', 'https://user.example')).toBe('https://user.example');
  });

  test('the redirect uri is the callback route under the base url', () => {
    expect(computeMicrosoftRedirectUri('https://example.com')).toBe(
      'https://example.com/microsoft_account/authentication',
    );
  });
});
