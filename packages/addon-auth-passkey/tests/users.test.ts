import { describe, expect, test } from 'bun:test';

import {
  addSessionTokenFields,
  canDeletePasskey,
  getAuthMethods,
  planDeletePasskey,
} from '../index';

// Odoo 20 source: models/res_users.py:16-21, 78-79 and
// models/auth_passkey_key.py:130-147.
describe('_get_auth_methods (res_users.py:16-21)', () => {
  test('prepends webauthn when a passkey exists', () => {
    expect(getAuthMethods(true, ['password'])).toEqual(['webauthn', 'password']);
    expect(getAuthMethods(true, [])).toEqual(['webauthn']);
  });

  test('keeps the base methods otherwise', () => {
    expect(getAuthMethods(false, ['password', 'totp'])).toEqual(['password', 'totp']);
    const base = ['password'];
    const result = getAuthMethods(false, base);
    expect(result).not.toBe(base);
  });
});

describe('_get_session_token_fields (res_users.py:78-79)', () => {
  test('adds the passkey ids to the base set', () => {
    expect(addSessionTokenFields(new Set(['password']))).toEqual(
      new Set(['password', 'auth_passkey_key_ids']),
    );
    expect(addSessionTokenFields(new Set())).toEqual(new Set(['auth_passkey_key_ids']));
  });
});

describe('action_delete_passkey ownership (auth_passkey_key.py:130-147)', () => {
  test('only the owner may delete', () => {
    expect(canDeletePasskey(2, 2)).toBe(true);
    expect(canDeletePasskey(2, 3)).toBe(false);
    expect(planDeletePasskey(2, 2)).toEqual({ kind: 'delete' });
    expect(planDeletePasskey(2, 3)).toEqual({ kind: 'denied' });
  });
});
