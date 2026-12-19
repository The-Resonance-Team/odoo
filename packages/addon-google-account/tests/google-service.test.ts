import { describe, expect, test } from 'bun:test';

import {
  GOOGLE_API_BASE_URL,
  GOOGLE_AUTH_ENDPOINT,
  GOOGLE_REQUEST_TIMEOUT,
  GOOGLE_TOKEN_ENDPOINT,
  buildAuthorizeUri,
  getClientId,
  getClientSecret,
  googleConfigKey,
} from '../index';

// Source: odoo-old/addons/google_account/models/google_service.py :15-69.
// The encoded query was produced with Odoo's url_encode.

describe('constants', () => {
  test('match the Odoo module constants', () => {
    expect(GOOGLE_REQUEST_TIMEOUT).toBe(20);
    expect(GOOGLE_AUTH_ENDPOINT).toBe('https://accounts.google.com/o/oauth2/auth');
    expect(GOOGLE_TOKEN_ENDPOINT).toBe('https://accounts.google.com/o/oauth2/token');
    expect(GOOGLE_API_BASE_URL).toBe('https://www.googleapis.com');
  });
});

describe('googleConfigKey', () => {
  test('builds the ir.config_parameter keys', () => {
    expect(googleConfigKey('gmail', 'id')).toBe('google_gmail_client_id');
    expect(googleConfigKey('gmail', 'secret')).toBe('google_gmail_client_secret');
  });
});

describe('getClientId and getClientSecret', () => {
  const config = (key: string) => `value of ${key}`;

  test('read the matching parameter', () => {
    expect(getClientId(config, 'drive')).toBe('value of google_drive_client_id');
    expect(getClientSecret(config, 'drive')).toBe('value of google_drive_client_secret');
  });
});

describe('buildAuthorizeUri', () => {
  const base = {
    clientId: 'abc.apps.googleusercontent.com',
    scope: 'https://www.googleapis.com/auth/gmail.readonly',
    redirectUri: 'https://example.com/google_account/authentication',
  };

  test('keeps the Odoo parameter order and encodes every value', () => {
    expect(
      buildAuthorizeUri({
        ...base,
        state: '{"s": "gmail", "f": "/my?foo=bar&error=pay"}',
        approvalPrompt: 'force',
        accessType: 'offline',
      }),
    ).toBe(
      'https://accounts.google.com/o/oauth2/auth?' +
        'response_type=code&client_id=abc.apps.googleusercontent.com' +
        '&scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fgmail.readonly' +
        '&redirect_uri=https%3A%2F%2Fexample.com%2Fgoogle_account%2Fauthentication' +
        '&state=%7B%22s%22%3A+%22gmail%22%2C+%22f%22%3A+%22%2Fmy%3Ffoo%3Dbar%26error%3Dpay%22%7D' +
        '&approval_prompt=force&access_type=offline',
    );
  });

  test('omits the optional parameters when they are falsy', () => {
    const minimal =
      'https://accounts.google.com/o/oauth2/auth?response_type=code&client_id=id&scope=a+b&redirect_uri=%2Fcb%3Fx%3D1%26y%3D2';
    expect(buildAuthorizeUri({ clientId: 'id', scope: 'a b', redirectUri: '/cb?x=1&y=2' })).toBe(
      minimal,
    );
    expect(
      buildAuthorizeUri({
        clientId: 'id',
        scope: 'a b',
        redirectUri: '/cb?x=1&y=2',
        state: '',
        approvalPrompt: '',
        accessType: '',
      }),
    ).toBe(minimal);
  });
});
