import { describe, expect, test } from 'bun:test';

import {
  AUTH_ERROR_TEMPLATE,
  AUTH_TEMPLATE,
  ONLY_INTERNAL_USERS_ERROR,
  buildAuthRedirect,
  computeAuthAppName,
  planAuthPage,
} from '@odoo/addon-mail-plugin';

// Odoo 20 source: addons/mail_plugin/controllers/authenticate.py.
// auth :21-32, auth_confirm :34-56.

describe('planAuthPage (auth, authenticate.py:21-32)', () => {
  test('a non-internal user gets the error page', () => {
    expect(planAuthPage(false)).toEqual({
      kind: 'error',
      template: AUTH_ERROR_TEMPLATE,
      error: ONLY_INTERNAL_USERS_ERROR,
    });
  });

  test('an internal user gets the allow/deny form', () => {
    expect(planAuthPage(true)).toEqual({ kind: 'render', template: AUTH_TEMPLATE });
  });
});

describe('computeAuthAppName (authenticate.py:48)', () => {
  test('info is appended after a colon when truthy', () => {
    expect(computeAuthAppName('Gmail', 'user@example.com')).toBe('Gmail: user@example.com');
  });

  test('empty or missing info keeps the friendly name', () => {
    expect(computeAuthAppName('Gmail')).toBe('Gmail');
    expect(computeAuthAppName('Gmail', '')).toBe('Gmail');
    expect(computeAuthAppName('Gmail', null)).toBe('Gmail');
  });
});

describe('buildAuthRedirect (auth_confirm, authenticate.py:34-56)', () => {
  const generateAuthCode = (_scope: string, name: string) => `CODE(${name})`;

  test('an accepted app adds success, auth_code and state to the query', () => {
    expect(
      buildAuthRedirect({
        redirect: 'https://mail.example.com/cb?foo=bar&state=old',
        accepted: true,
        scope: 'outlook',
        friendlyName: 'Gmail',
        info: 'user@example.com',
        state: 'xyz',
        generateAuthCode,
      }),
    ).toBe(
      'https://mail.example.com/cb?foo=bar&state=xyz&success=1&auth_code=CODE%28Gmail%3A+user%40example.com%29',
    );
  });

  test('a denied app only sets success=0 and echoes the state', () => {
    expect(
      buildAuthRedirect({
        redirect: 'https://mail.example.com/cb',
        accepted: false,
        scope: 'outlook',
        friendlyName: 'Gmail',
        state: 'xyz',
        generateAuthCode,
      }),
    ).toBe('https://mail.example.com/cb?success=0&state=xyz');
  });

  test('a missing state is encoded as an empty value', () => {
    expect(
      buildAuthRedirect({
        redirect: 'https://mail.example.com/cb',
        accepted: false,
        scope: 'outlook',
        friendlyName: 'Gmail',
        generateAuthCode,
      }),
    ).toBe('https://mail.example.com/cb?success=0&state=');
  });

  test('keeps the fragment and encodes like Python quote_plus', () => {
    expect(
      buildAuthRedirect({
        redirect: 'https://mail.example.com/cb?a=1#frag',
        accepted: false,
        scope: 'outlook',
        friendlyName: 'Gmail',
        state: 'a b~c',
        generateAuthCode,
      }),
    ).toBe('https://mail.example.com/cb?a=1&success=0&state=a+b~c#frag');
  });

  test('an existing key keeps its position when replaced', () => {
    expect(
      buildAuthRedirect({
        redirect: 'https://mail.example.com/cb?success=9&x=1',
        accepted: false,
        scope: 'outlook',
        friendlyName: 'Gmail',
        state: '',
        generateAuthCode,
      }),
    ).toBe('https://mail.example.com/cb?success=0&x=1&state=');
  });
});
