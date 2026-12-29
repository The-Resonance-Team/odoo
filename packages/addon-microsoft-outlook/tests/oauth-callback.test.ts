import { describe, expect, test } from 'bun:test';

import {
  OUTLOOK_OAUTH_ERROR_REDIRECT,
  checkOutlookEmailMatch,
  computeOutlookRedirectUrl,
  decodeIdTokenPayload,
  extractEmailFromIdToken,
  isValidOutlookCsrfToken,
  parseOutlookOauthState,
  planOutlookTokenStorage,
} from '../index';

// Source: controllers/main.py:20-142.

describe('parseOutlookOauthState (main.py:37-45)', () => {
  test('reads the three state keys', () => {
    expect(
      parseOutlookOauthState('{"model": "ir.mail_server", "id": 42, "csrf_token": "abc123"}'),
    ).toEqual({
      model: 'ir.mail_server',
      recordId: 42,
      csrfToken: 'abc123',
    });
  });
  test('coerces the id like int()', () => {
    expect(parseOutlookOauthState('{"model":"m","id":"42","csrf_token":"t"}')?.recordId).toBe(42);
    expect(parseOutlookOauthState('{"model":"m","id":true,"csrf_token":"t"}')?.recordId).toBe(1);
  });
  test('rejects a missing or malformed state', () => {
    expect(parseOutlookOauthState(null)).toBeNull();
    expect(parseOutlookOauthState('not json')).toBeNull();
    expect(parseOutlookOauthState('{"model":"m","id":1}')).toBeNull();
    expect(parseOutlookOauthState('[1,2]')).toBeNull();
  });
});

describe('isValidOutlookCsrfToken (main.py:86-88)', () => {
  test('accepts only a non-empty equal token', () => {
    expect(isValidOutlookCsrfToken('abc', 'abc')).toBe(true);
    expect(isValidOutlookCsrfToken('abc', 'abd')).toBe(false);
    expect(isValidOutlookCsrfToken('', 'abc')).toBe(false);
    expect(isValidOutlookCsrfToken(null, 'abc')).toBe(false);
  });
});

describe('computeOutlookRedirectUrl (main.py:129-142)', () => {
  test('an admin editing a standard server returns to the server form', () => {
    expect(
      computeOutlookRedirectUrl({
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
      computeOutlookRedirectUrl({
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
      computeOutlookRedirectUrl({
        modelName: 'ir.mail_server',
        recordId: 7,
        outgoingMailServerId: 7,
        isAdmin: true,
        userId: 3,
      }),
    ).toBe('/odoo/my-preferences/3');
    expect(
      computeOutlookRedirectUrl({
        modelName: 'ir.mail_server',
        recordId: 7,
        outgoingMailServerId: 8,
        isAdmin: false,
        userId: 3,
      }),
    ).toBe('/odoo/my-preferences/3');
  });
});

describe('checkOutlookEmailMatch (main.py:92-119)', () => {
  const base = {
    modelName: 'ir.mail_server',
    ownerUserId: 5 as number | false,
    isAdmin: true,
    email: 'login@outlook.com',
    serverEmail: 'server@example.com',
    normalizedEmail: 'login@outlook.com',
    normalizedServerEmail: 'server@example.com',
  };

  test('does not apply to incoming servers or to an admin without owner', () => {
    expect(checkOutlookEmailMatch({ ...base, modelName: 'fetchmail.server' })).toBeNull();
    expect(checkOutlookEmailMatch({ ...base, ownerUserId: false })).toBeNull();
  });

  test('a matching email passes', () => {
    expect(
      checkOutlookEmailMatch({ ...base, normalizedServerEmail: 'login@outlook.com' }),
    ).toBeNull();
  });

  test('a different email fails, for an owner or a non-admin', () => {
    expect(checkOutlookEmailMatch(base)).toBe(
      "Oops, you're creating an authorization to send from login@outlook.com but your address is server@example.com. Make sure your addresses match!",
    );
    expect(checkOutlookEmailMatch({ ...base, ownerUserId: false, isAdmin: false })).toBe(
      "Oops, you're creating an authorization to send from login@outlook.com but your address is server@example.com. Make sure your addresses match!",
    );
  });

  test('missing values interpolate as Python None', () => {
    expect(checkOutlookEmailMatch({ ...base, email: null, normalizedEmail: null })).toContain(
      'send from None but your address is server@example.com',
    );
  });
});

describe('decodeIdTokenPayload / extractEmailFromIdToken (main.py:105-108)', () => {
  test('decodes the middle JWT payload and extracts email', () => {
    // payload: {"email":"user@example.com","sub":"1"}
    const payload = Buffer.from(JSON.stringify({ email: 'user@example.com', sub: '1' })).toString(
      'base64url',
    );
    const token = `header.${payload}.sig`;
    expect(decodeIdTokenPayload(token)).toEqual({ email: 'user@example.com', sub: '1' });
    expect(extractEmailFromIdToken(token)).toBe('user@example.com');
  });

  test('handles base64 padding', () => {
    const payload = Buffer.from(JSON.stringify({ email: 'a@b.co' }))
      .toString('base64')
      .replace(/=+$/, '');
    const token = `h.${payload}.s`;
    expect(extractEmailFromIdToken(token)).toBe('a@b.co');
  });

  test('returns null on malformed input', () => {
    expect(decodeIdTokenPayload('nope')).toBeNull();
    expect(extractEmailFromIdToken('a.b.c')).toBeNull();
  });
});

describe('planOutlookTokenStorage (main.py:121-127)', () => {
  test('writes the active flag, both tokens and the expiration', () => {
    expect(
      planOutlookTokenStorage({ accessToken: 'access', expiration: 1000, refreshToken: 'refresh' }),
    ).toEqual({
      active: true,
      microsoft_outlook_access_token: 'access',
      microsoft_outlook_access_token_expiration: 1000,
      microsoft_outlook_refresh_token: 'refresh',
    });
  });
});

describe('OAuth error redirect constant', () => {
  test('keeps the Odoo redirect', () => {
    expect(OUTLOOK_OAUTH_ERROR_REDIRECT).toBe('/odoo');
  });
});
