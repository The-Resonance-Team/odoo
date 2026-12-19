import { describe, expect, test } from 'bun:test';

import { mergeUserInfo, normalizeUserInfo, OAUTH_SUBJECT_KEYS, userInfoError } from '../index';

// Odoo 20 source: odoo-old/addons/auth_oauth/models/res_users.py:62-87.

describe('userInfoError (res_users.py:67-68)', () => {
  test('a truthy error is returned', () => {
    expect(userInfoError({ error: 'invalid_token' })).toBe('invalid_token');
  });

  test('no error or a falsy error is null', () => {
    expect(userInfoError({})).toBeNull();
    expect(userInfoError({ error: '' })).toBeNull();
    expect(userInfoError({ error: false })).toBeNull();
  });
});

describe('mergeUserInfo (res_users.py:69-71)', () => {
  test('the data endpoint overrides the userinfo fields', () => {
    expect(mergeUserInfo({ a: 1, b: 2 }, { b: 3, c: 4 })).toEqual({
      a: 1,
      b: 3,
      c: 4,
    });
  });
});

describe('normalizeUserInfo (res_users.py:72-87)', () => {
  test('the subject keys are tried in sub, id, user_id order', () => {
    expect(OAUTH_SUBJECT_KEYS).toEqual(['sub', 'id', 'user_id']);
    expect(normalizeUserInfo({ sub: 's', id: 'i', user_id: 'u', email: 'e' })).toEqual({
      ok: true,
      value: { email: 'e', user_id: 's' },
    });
    expect(normalizeUserInfo({ id: 'i', user_id: 'u' })).toEqual({
      ok: true,
      value: { user_id: 'i' },
    });
    expect(normalizeUserInfo({ user_id: 'u' })).toEqual({
      ok: true,
      value: { user_id: 'u' },
    });
  });

  test('every candidate key is popped, even the ones after the winner', () => {
    expect(normalizeUserInfo({ sub: 's', id: 'i' })).toEqual({
      ok: true,
      value: { user_id: 's' },
    });
  });

  test('a falsy candidate is skipped', () => {
    expect(normalizeUserInfo({ sub: '', id: 'i' })).toEqual({
      ok: true,
      value: { user_id: 'i' },
    });
  });

  test('no subject is an error', () => {
    expect(normalizeUserInfo({})).toEqual({
      ok: false,
      error: 'missing-subject-identity',
    });
    expect(normalizeUserInfo({ sub: 0, id: false, user_id: '' })).toEqual({
      ok: false,
      error: 'missing-subject-identity',
    });
  });

  test('the input is not mutated', () => {
    const validation = { sub: 's', email: 'e' };
    normalizeUserInfo(validation);
    expect(validation).toEqual({ sub: 's', email: 'e' });
  });
});
