import { describe, expect, test } from 'bun:test';

import {
  accessTokenFromParams,
  checkOAuthTokenCredential,
  generateSignupValues,
  planOAuthSignin,
  resolveAuthOAuthResult,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_oauth/models/res_users.py:89-171.

const VALIDATION = { user_id: 'uid1' };

describe('generateSignupValues (res_users.py:89-106)', () => {
  test('uses the userinfo email and name', () => {
    expect(
      generateSignupValues({
        provider: 7,
        validation: { user_id: 'uid1', email: 'a@b', name: 'Alice' },
        accessToken: 'tok',
      }),
    ).toEqual({
      name: 'Alice',
      login: 'a@b',
      email: 'a@b',
      oauth_provider_id: 7,
      oauth_uid: 'uid1',
      oauth_access_token: 'tok',
      active: true,
    });
  });

  test('falls back to provider_<id>_user_<uid> for the email and name', () => {
    expect(
      generateSignupValues({
        provider: 7,
        validation: VALIDATION,
        accessToken: 'tok',
      }),
    ).toEqual({
      name: 'provider_7_user_uid1',
      login: 'provider_7_user_uid1',
      email: 'provider_7_user_uid1',
      oauth_provider_id: 7,
      oauth_uid: 'uid1',
      oauth_access_token: 'tok',
      active: true,
    });
  });

  test('the name defaults to the email', () => {
    expect(
      generateSignupValues({
        provider: 7,
        validation: { user_id: 'u', email: 'a@b' },
        accessToken: 'tok',
      }).name,
    ).toBe('a@b');
  });

  test('the context timezone is added only when set', () => {
    expect(
      generateSignupValues({
        provider: 7,
        validation: VALIDATION,
        accessToken: 'tok',
        signupTz: 'Europe/Brussels',
      }).tz,
    ).toBe('Europe/Brussels');
    expect(
      generateSignupValues({
        provider: 7,
        validation: VALIDATION,
        accessToken: 'tok',
      }),
    ).not.toHaveProperty('tz');
  });

  test('an explicitly null email stays null like dict.get', () => {
    expect(
      generateSignupValues({
        provider: 7,
        validation: { user_id: 'u', email: null },
        accessToken: 'tok',
      }),
    ).toMatchObject({ name: null, login: null, email: null });
  });
});

describe('planOAuthSignin (res_users.py:108-137)', () => {
  test('an existing user gets the token written', () => {
    expect(
      planOAuthSignin({
        provider: 7,
        validation: VALIDATION,
        params: { access_token: 'tok' },
        existingLogin: 'alice',
      }),
    ).toEqual({
      kind: 'existing',
      login: 'alice',
      write: { oauth_access_token: 'tok' },
    });
  });

  test('an existing user without an access token is an error', () => {
    expect(
      planOAuthSignin({
        provider: 7,
        validation: VALIDATION,
        params: {},
        existingLogin: 'alice',
      }),
    ).toEqual({ kind: 'error', error: 'missing-access-token' });
  });

  test('no user creation stops before reading the state', () => {
    expect(
      planOAuthSignin({
        provider: 7,
        validation: VALIDATION,
        params: { access_token: 'tok', state: 'not json' },
        existingLogin: null,
        noUserCreation: true,
      }),
    ).toEqual({ kind: 'none' });
  });

  test('a new user gets the signup values and the state token', () => {
    expect(
      planOAuthSignin({
        provider: 7,
        validation: { user_id: 'uid1', email: 'a@b' },
        params: {
          access_token: 'tok',
          state: '{"d":"db1","p":7,"t":"signup-token"}',
        },
        existingLogin: null,
        signupTz: 'Europe/Brussels',
      }),
    ).toEqual({
      kind: 'signup',
      values: {
        name: 'a@b',
        login: 'a@b',
        email: 'a@b',
        oauth_provider_id: 7,
        oauth_uid: 'uid1',
        oauth_access_token: 'tok',
        active: true,
        tz: 'Europe/Brussels',
      },
      token: 'signup-token',
    });
  });

  test('the signup token is null when the state has none', () => {
    const plan = planOAuthSignin({
      provider: 7,
      validation: VALIDATION,
      params: { access_token: 'tok', state: '{"d":"db1","p":7}' },
      existingLogin: null,
    });
    expect(plan).toMatchObject({ kind: 'signup', token: null });
  });

  test('an unreadable state is an error', () => {
    expect(
      planOAuthSignin({
        provider: 7,
        validation: VALIDATION,
        params: { access_token: 'tok', state: 'not json' },
        existingLogin: null,
      }),
    ).toEqual({ kind: 'error', error: 'invalid-state' });
  });
});

describe('accessTokenFromParams (res_users.py:146)', () => {
  test('returns the token or null, keeping an empty string', () => {
    expect(accessTokenFromParams({ access_token: 'tok' })).toBe('tok');
    expect(accessTokenFromParams({})).toBeNull();
    expect(accessTokenFromParams({ access_token: '' })).toBe('');
  });
});

describe('resolveAuthOAuthResult (res_users.py:139-154)', () => {
  test('a login returns the credentials tuple', () => {
    expect(
      resolveAuthOAuthResult({
        dbName: 'db1',
        login: 'alice',
        accessToken: 'tok',
      }),
    ).toEqual({
      ok: true,
      value: { dbName: 'db1', login: 'alice', accessToken: 'tok' },
    });
  });

  test('a falsy login is access denied', () => {
    expect(resolveAuthOAuthResult({ dbName: 'db1', login: null, accessToken: 'tok' })).toEqual({
      ok: false,
      error: 'access-denied',
    });
    expect(resolveAuthOAuthResult({ dbName: 'db1', login: '', accessToken: 'tok' })).toEqual({
      ok: false,
      error: 'access-denied',
    });
  });
});

describe('checkOAuthTokenCredential (res_users.py:156-171)', () => {
  const context = {
    uid: 3,
    interactive: false,
    rpcApiKeysOnly: false,
    userActive: true,
    storedToken: 'tok',
  };

  test('a matching oauth token is accepted', () => {
    expect(checkOAuthTokenCredential({ type: 'oauth_token', token: 'tok' }, context)).toEqual({
      allowed: true,
      uid: 3,
      authMethod: 'oauth',
      mfa: 'default',
    });
  });

  test('interactive sessions bypass the rpc-api-keys-only restriction', () => {
    expect(
      checkOAuthTokenCredential(
        { type: 'oauth_token', token: 'tok' },
        { ...context, rpcApiKeysOnly: true },
      ),
    ).toEqual({ allowed: false });
    expect(
      checkOAuthTokenCredential(
        { type: 'oauth_token', token: 'tok' },
        { ...context, rpcApiKeysOnly: true, interactive: true },
      ),
    ).toMatchObject({ allowed: true });
  });

  test('an inactive user, another type or a mismatching token is refused', () => {
    expect(
      checkOAuthTokenCredential(
        { type: 'oauth_token', token: 'tok' },
        { ...context, userActive: false },
      ),
    ).toEqual({ allowed: false });
    expect(checkOAuthTokenCredential({ type: 'password', token: 'tok' }, context)).toEqual({
      allowed: false,
    });
    expect(checkOAuthTokenCredential({ type: 'oauth_token', token: 'other' }, context)).toEqual({
      allowed: false,
    });
    expect(checkOAuthTokenCredential({ type: 'oauth_token' }, context)).toEqual({ allowed: false });
  });
});
