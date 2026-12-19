import { describe, expect, test } from 'bun:test';

import {
  LDAP_NO_LOCAL_USER_MESSAGE,
  normalizeLdapLogin,
  planGetOrCreateUser,
  type PlanGetOrCreateUserInput,
  type SelectedLdapEntry,
} from '../index';

// Source: odoo-old/addons/auth_ldap/models/res_company_ldap.py:235-262.

const entry: SelectedLdapEntry = {
  dn: 'uid=Demo,dc=example,dc=org',
  attributes: { cn: ['Demo User'] },
};

function input(overrides: Partial<PlanGetOrCreateUserInput> = {}): PlanGetOrCreateUserInput {
  return {
    login: 'Demo',
    existingUser: null,
    createUser: true,
    templateUserId: null,
    companyId: 2,
    entry,
    ...overrides,
  };
}

describe('normalizeLdapLogin (res_company_ldap.py:246)', () => {
  test('lowercases and strips', () => {
    expect(normalizeLdapLogin(' Demo.User ')).toBe('demo.user');
    expect(normalizeLdapLogin('ADMIN')).toBe('admin');
  });
});

describe('planGetOrCreateUser (res_company_ldap.py:246-262)', () => {
  test('an existing active user is returned', () => {
    expect(planGetOrCreateUser(input({ existingUser: { id: 7, active: true } }))).toEqual({
      kind: 'existing',
      userId: 7,
    });
  });

  test('an existing active user wins even without create_user', () => {
    expect(
      planGetOrCreateUser(input({ existingUser: { id: 7, active: true }, createUser: false })),
    ).toEqual({ kind: 'existing', userId: 7 });
  });

  test('an existing inactive user is denied even when create_user is set', () => {
    expect(planGetOrCreateUser(input({ existingUser: { id: 7, active: false } }))).toEqual({
      kind: 'denied',
      message: LDAP_NO_LOCAL_USER_MESSAGE,
    });
  });

  test('without create_user a missing user is denied', () => {
    expect(planGetOrCreateUser(input({ createUser: false }))).toEqual({
      kind: 'denied',
      message: 'No local user found for LDAP login and not configured to create one',
    });
  });

  test('a new user is created with the mapped values and normalized login', () => {
    expect(planGetOrCreateUser(input({ login: ' Demo@Example.com ' }))).toEqual({
      kind: 'create',
      values: {
        name: 'Demo User',
        login: 'demo@example.com',
        company_id: 2,
        email: 'demo@example.com',
      },
    });
  });

  test('a template user is copied with active forced true', () => {
    expect(planGetOrCreateUser(input({ templateUserId: 9 }))).toEqual({
      kind: 'copy-template',
      templateUserId: 9,
      values: {
        name: 'Demo User',
        login: 'demo',
        company_id: 2,
        active: true,
      },
    });
  });

  test('a missing cn value raises like the Odoo indexing does', () => {
    expect(() => planGetOrCreateUser(input({ entry: { dn: entry.dn, attributes: {} } }))).toThrow(
      "LDAP entry has no 'cn' attribute value",
    );
  });
});
