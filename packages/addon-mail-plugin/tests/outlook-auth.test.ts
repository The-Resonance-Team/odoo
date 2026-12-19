import { describe, expect, test } from 'bun:test';

import { OUTLOOK_SCOPE, decideOutlookAuth } from '@odoo/addon-mail-plugin';
import type { OutlookCredentialsCheck } from '@odoo/addon-mail-plugin';

// Odoo 20 source: addons/mail_plugin/models/ir_http.py
// IrHttp._auth_method_outlook :17-33.

function credentials(validKey: string | null, userId = 7): OutlookCredentialsCheck {
  return (scope, key) => (scope === OUTLOOK_SCOPE && key === validKey ? userId : null);
}

describe('decideOutlookAuth (_auth_method_outlook, ir_http.py:17-33)', () => {
  test('a missing Authorization header is Unauthorized', () => {
    expect(
      decideOutlookAuth({ authorizationHeader: null, checkCredentials: credentials('t') }),
    ).toEqual({
      kind: 'unauthorized',
      reason: 'Access token missing',
      wwwAuthenticate: 'bearer',
    });
    expect(
      decideOutlookAuth({ authorizationHeader: '', checkCredentials: credentials('t') }),
    ).toEqual({ kind: 'unauthorized', reason: 'Access token missing', wwwAuthenticate: 'bearer' });
  });

  test('the Bearer prefix is stripped before the credentials check', () => {
    expect(
      decideOutlookAuth({
        authorizationHeader: 'Bearer token-1',
        checkCredentials: credentials('token-1'),
      }),
    ).toEqual({ kind: 'authenticated', userId: 7, accessToken: 'token-1' });
  });

  test('a header without the Bearer prefix is used as the key', () => {
    expect(
      decideOutlookAuth({
        authorizationHeader: 'token-1',
        checkCredentials: credentials('token-1'),
      }),
    ).toEqual({ kind: 'authenticated', userId: 7, accessToken: 'token-1' });
  });

  test('the prefix match is case-sensitive, as startswith is', () => {
    expect(
      decideOutlookAuth({
        authorizationHeader: 'bearer token-1',
        checkCredentials: credentials('bearer token-1'),
      }),
    ).toEqual({ kind: 'authenticated', userId: 7, accessToken: 'bearer token-1' });
  });

  test('an unknown key is Unauthorized', () => {
    expect(
      decideOutlookAuth({
        authorizationHeader: 'Bearer nope',
        checkCredentials: credentials('token-1'),
      }),
    ).toEqual({ kind: 'unauthorized', reason: 'Access token invalid', wwwAuthenticate: 'bearer' });
  });

  test('a zero user id counts as invalid, as Odoo truthiness does', () => {
    expect(
      decideOutlookAuth({
        authorizationHeader: 'Bearer token-1',
        checkCredentials: () => 0,
      }),
    ).toEqual({ kind: 'unauthorized', reason: 'Access token invalid', wwwAuthenticate: 'bearer' });
  });

  test('the Outlook scope is odoo.plugin.outlook', () => {
    expect(OUTLOOK_SCOPE).toBe('odoo.plugin.outlook');
    let seenScope = '';
    decideOutlookAuth({
      authorizationHeader: 'Bearer token-1',
      checkCredentials: (scope) => {
        seenScope = scope;
        return 7;
      },
    });
    expect(seenScope).toBe('odoo.plugin.outlook');
  });
});
