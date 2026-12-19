import { describe, expect, test } from 'bun:test';

import {
  GMAIL_OAUTH_ERROR_MESSAGE,
  GMAIL_OAUTH_ERROR_REDIRECT,
  checkGmailEmailMatch,
  computeGmailRedirectUrl,
  isValidGmailCsrfToken,
  parseGmailOauthState,
  planGmailTokenStorage,
} from '../index';

// Source: controllers/main.py:19-139.

describe('parseGmailOauthState (main.py:35-42)', () => {
  test('reads the three state keys', () => {
    expect(
      parseGmailOauthState('{"model": "ir.mail_server", "id": 42, "csrf_token": "abc123"}'),
    ).toEqual({ model: 'ir.mail_server', recordId: 42, csrfToken: 'abc123' });
  });

  test('coerces the id like int()', () => {
    expect(parseGmailOauthState('{"model": "m", "id": "42", "csrf_token": "t"}')?.recordId).toBe(
      42,
    );
    expect(parseGmailOauthState('{"model": "m", "id": true, "csrf_token": "t"}')?.recordId).toBe(1);
    expect(parseGmailOauthState('{"model": "m", "id": false, "csrf_token": "t"}')?.recordId).toBe(
      0,
    );
    expect(parseGmailOauthState('{"model": "m", "id": 42.9, "csrf_token": "t"}')?.recordId).toBe(
      42,
    );
  });

  test('rejects a missing or malformed state', () => {
    expect(parseGmailOauthState(null)).toBeNull();
    expect(parseGmailOauthState('not json')).toBeNull();
    expect(parseGmailOauthState('{"model": "m", "id": 1}')).toBeNull();
    expect(parseGmailOauthState('{"id": 1, "csrf_token": "t"}')).toBeNull();
    expect(parseGmailOauthState('{"model": "m", "id": "x", "csrf_token": "t"}')).toBeNull();
    expect(parseGmailOauthState('[1, 2]')).toBeNull();
  });
});

describe('isValidGmailCsrfToken (main.py:84-86, odoo/tools/misc.py:1641)', () => {
  test('accepts only a non-empty equal token', () => {
    expect(isValidGmailCsrfToken('abc', 'abc')).toBe(true);
    expect(isValidGmailCsrfToken('abc', 'abd')).toBe(false);
    expect(isValidGmailCsrfToken('', 'abc')).toBe(false);
    expect(isValidGmailCsrfToken(null, 'abc')).toBe(false);
  });

  test('rejects non-ASCII strings like hmac.compare_digest', () => {
    expect(() => isValidGmailCsrfToken('é', 'é')).toThrow(TypeError);
  });
});

describe('computeGmailRedirectUrl (main.py:125-139)', () => {
  test('an admin editing a standard server returns to the server form', () => {
    expect(
      computeGmailRedirectUrl({
        modelName: 'ir.mail_server',
        recordId: 7,
        outgoingMailServerId: 8,
        isAdmin: true,
        userId: 3,
      }),
    ).toBe('/odoo/ir.mail_server/7');
  });

  test('another model returns to its form for an admin', () => {
    expect(
      computeGmailRedirectUrl({
        modelName: 'fetchmail.server',
        recordId: 7,
        outgoingMailServerId: 7,
        isAdmin: true,
        userId: 3,
      }),
    ).toBe('/odoo/fetchmail.server/7');
  });

  test('the user outgoing server or a non-admin returns to preferences', () => {
    expect(
      computeGmailRedirectUrl({
        modelName: 'ir.mail_server',
        recordId: 7,
        outgoingMailServerId: 7,
        isAdmin: true,
        userId: 3,
      }),
    ).toBe('/odoo/my-preferences/3');
    expect(
      computeGmailRedirectUrl({
        modelName: 'ir.mail_server',
        recordId: 7,
        outgoingMailServerId: 8,
        isAdmin: false,
        userId: 3,
      }),
    ).toBe('/odoo/my-preferences/3');
  });
});

describe('checkGmailEmailMatch (main.py:90-115)', () => {
  const base = {
    modelName: 'ir.mail_server',
    ownerUserId: 5 as number | false,
    isAdmin: true,
    verifiedEmail: true,
    email: 'login@gmail.com',
    serverEmail: 'server@example.com',
    normalizedEmail: 'login@gmail.com',
    normalizedServerEmail: 'server@example.com',
  };

  test('does not apply to incoming servers or to an admin without owner', () => {
    expect(checkGmailEmailMatch({ ...base, modelName: 'fetchmail.server' })).toBeNull();
    expect(checkGmailEmailMatch({ ...base, ownerUserId: false })).toBeNull();
  });

  test('a matching verified email passes', () => {
    expect(checkGmailEmailMatch({ ...base, normalizedServerEmail: 'login@gmail.com' })).toBeNull();
  });

  test('an unverified email fails', () => {
    expect(checkGmailEmailMatch({ ...base, verifiedEmail: false })).toBe(
      "Oops, you're creating an authorization to send from login@gmail.com but your address is server@example.com. Make sure your addresses match!",
    );
  });

  test('a different email fails, for an owner or a non-admin', () => {
    expect(checkGmailEmailMatch(base)).toBe(
      "Oops, you're creating an authorization to send from login@gmail.com but your address is server@example.com. Make sure your addresses match!",
    );
    expect(checkGmailEmailMatch({ ...base, ownerUserId: false, isAdmin: false })).toBe(
      "Oops, you're creating an authorization to send from login@gmail.com but your address is server@example.com. Make sure your addresses match!",
    );
  });

  test('missing values interpolate as Python None', () => {
    expect(checkGmailEmailMatch({ ...base, email: null, normalizedEmail: null })).toContain(
      'send from None but your address is server@example.com',
    );
  });
});

describe('planGmailTokenStorage (main.py:117-122)', () => {
  test('writes the active flag, both tokens and the expiration', () => {
    expect(
      planGmailTokenStorage({ accessToken: 'access', expiration: 1000, refreshToken: 'refresh' }),
    ).toEqual({
      active: true,
      google_gmail_access_token: 'access',
      google_gmail_access_token_expiration: 1000,
      google_gmail_refresh_token: 'refresh',
    });
  });
});

describe('OAuth error page constants (main.py:28-33)', () => {
  test('keep the Odoo text and redirect', () => {
    expect(GMAIL_OAUTH_ERROR_MESSAGE).toBe('An error occurred during the authentication process.');
    expect(GMAIL_OAUTH_ERROR_REDIRECT).toBe('/odoo');
  });
});
