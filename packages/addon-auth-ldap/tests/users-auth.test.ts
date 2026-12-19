import { describe, expect, test } from 'bun:test';

import {
  ldapAuthResult,
  planLdapCheckCredentials,
  planLdapLogin,
  planUserPasswordChange,
  type PlanLdapCheckCredentialsInput,
  type SelectedLdapEntry,
} from '../index';

// Source: odoo-old/addons/auth_ldap/models/res_users.py:13-61.

const entry: SelectedLdapEntry = { dn: 'uid=demo,dc=example,dc=org', attributes: {} };

describe('ldapAuthResult (models/res_users.py:27-31, 45-49)', () => {
  test('tags the session result as an LDAP authentication', () => {
    expect(ldapAuthResult(5)).toEqual({ uid: 5, auth_method: 'ldap', mfa: 'default' });
  });
});

describe('planLdapLogin (_login, models/res_users.py:13-32)', () => {
  test('an existing local user re-raises without querying LDAP', () => {
    expect(planLdapLogin({ localUserExists: true, entries: [entry] })).toEqual({
      kind: 'rethrow',
    });
  });

  test('the first authenticating configuration wins', () => {
    expect(planLdapLogin({ localUserExists: false, entries: [null, entry, entry] })).toEqual({
      kind: 'ldap',
      configIndex: 1,
      entry,
    });
  });

  test('no authenticating configuration re-raises', () => {
    expect(planLdapLogin({ localUserExists: false, entries: [null, null] })).toEqual({
      kind: 'rethrow',
    });
    expect(planLdapLogin({ localUserExists: false, entries: [] })).toEqual({ kind: 'rethrow' });
  });
});

describe('planLdapCheckCredentials (_check_credentials, models/res_users.py:34-50)', () => {
  function input(
    overrides: Partial<PlanLdapCheckCredentialsInput> = {},
  ): PlanLdapCheckCredentialsInput {
    return {
      type: 'password',
      password: 'secret',
      interactive: true,
      rpcApiKeysOnly: true,
      userActive: true,
      entries: [entry],
      ...overrides,
    };
  }

  test('only a non-empty password credential falls back to LDAP', () => {
    expect(planLdapCheckCredentials(input({ type: 'oauth' }))).toEqual({ kind: 'rethrow' });
    expect(planLdapCheckCredentials(input({ password: '' }))).toEqual({ kind: 'rethrow' });
    expect(planLdapCheckCredentials(input({ password: null }))).toEqual({ kind: 'rethrow' });
  });

  test('interactive access authenticates on the first entry', () => {
    expect(planLdapCheckCredentials(input({ entries: [null, entry] }))).toEqual({
      kind: 'ldap',
      configIndex: 1,
    });
  });

  test('non-interactive access needs no RPC API key restriction', () => {
    expect(planLdapCheckCredentials(input({ interactive: false, rpcApiKeysOnly: true }))).toEqual({
      kind: 'rethrow',
    });
    expect(planLdapCheckCredentials(input({ interactive: false, rpcApiKeysOnly: false }))).toEqual({
      kind: 'ldap',
      configIndex: 0,
    });
  });

  test('an inactive user never falls back to LDAP', () => {
    expect(planLdapCheckCredentials(input({ userActive: false }))).toEqual({ kind: 'rethrow' });
  });

  test('no authenticating entry re-raises', () => {
    expect(planLdapCheckCredentials(input({ entries: [null] }))).toEqual({ kind: 'rethrow' });
    expect(planLdapCheckCredentials(input({ entries: [] }))).toEqual({ kind: 'rethrow' });
  });
});

describe('planUserPasswordChange (_change_password, models/res_users.py:52-61)', () => {
  test('without a new password the super implementation runs', () => {
    expect(planUserPasswordChange({ newPassword: '', login: 'demo', ldapChanged: [true] })).toEqual(
      { kind: 'super' },
    );
    expect(
      planUserPasswordChange({ newPassword: null, login: 'demo', ldapChanged: [true] }),
    ).toEqual({ kind: 'super' });
  });

  test('the first LDAP change logs and clears the local password', () => {
    expect(
      planUserPasswordChange({ newPassword: 'bar', login: 'demo', ldapChanged: [false, true] }),
    ).toEqual({
      kind: 'ldap',
      configIndex: 1,
      logMessage: "LDAP password change for 'demo'",
      clearLocalPassword: true,
    });
  });

  test('no LDAP change falls through to super', () => {
    expect(
      planUserPasswordChange({ newPassword: 'bar', login: 'demo', ldapChanged: [false, false] }),
    ).toEqual({ kind: 'super' });
    expect(planUserPasswordChange({ newPassword: 'bar', login: 'demo', ldapChanged: [] })).toEqual({
      kind: 'super',
    });
  });
});
