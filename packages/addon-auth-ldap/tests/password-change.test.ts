import { describe, expect, test } from 'bun:test';

import {
  canChangeLdapPassword,
  ldapPasswordModify,
  planLdapPasswordChange,
  resolveLdapPasswordModify,
  type LdapIdentityCheckEntry,
  type LdapPasswordChangeAccess,
  type SelectedLdapEntry,
} from '../index';

// Source: odoo-old/addons/auth_ldap/models/res_company_ldap.py:264-291;
// odoo-old/addons/auth_ldap/models/res_users.py:52-69.

const entry: SelectedLdapEntry = { dn: 'uid=demo,dc=example,dc=org', attributes: {} };

const expectedEntry: LdapIdentityCheckEntry = { db: 'odoo', ldap_id: 4, dn: entry.dn };

function access(overrides: Partial<LdapPasswordChangeAccess> = {}): LdapPasswordChangeAccess {
  return {
    isAdmin: false,
    hasRequest: true,
    identityCheckLast: 1000,
    identityCheckEntry: expectedEntry,
    expectedEntry,
    now: 1000,
    ...overrides,
  };
}

describe('canChangeLdapPassword (res_company_ldap.py:269-278)', () => {
  test('an admin always may', () => {
    expect(
      canChangeLdapPassword(
        access({
          isAdmin: true,
          hasRequest: false,
          identityCheckLast: null,
          identityCheckEntry: null,
        }),
      ),
    ).toBe(true);
  });

  test('a non-admin needs a bound request', () => {
    expect(canChangeLdapPassword(access({ hasRequest: false }))).toBe(false);
  });

  test('a fresh identity check for the same entry allows it', () => {
    expect(canChangeLdapPassword(access({ identityCheckLast: 999 }))).toBe(true);
    expect(canChangeLdapPassword(access({ identityCheckLast: 401 }))).toBe(true);
  });

  test('a stale identity check at the timeout boundary refuses', () => {
    expect(canChangeLdapPassword(access({ identityCheckLast: 400 }))).toBe(false);
    expect(canChangeLdapPassword(access({ identityCheckLast: 399 }))).toBe(false);
  });

  test('a missing identity check is stale', () => {
    expect(canChangeLdapPassword(access({ identityCheckLast: null }))).toBe(false);
    expect(canChangeLdapPassword(access({ identityCheckEntry: null }))).toBe(false);
  });

  test('a different database, configuration or dn refuses', () => {
    for (const changed of [
      { ...expectedEntry, db: 'other' },
      { ...expectedEntry, ldap_id: 5 },
      { ...expectedEntry, dn: 'uid=other' },
    ]) {
      expect(canChangeLdapPassword(access({ identityCheckEntry: changed }))).toBe(false);
    }
  });

  test('the timeout can be overridden', () => {
    expect(canChangeLdapPassword(access({ identityCheckLast: 950, timeout: 60 }))).toBe(true);
    expect(canChangeLdapPassword(access({ identityCheckLast: 900, timeout: 60 }))).toBe(false);
  });
});

describe('planLdapPasswordChange (res_company_ldap.py:266-278)', () => {
  test('no entry skips before the permission check', () => {
    expect(planLdapPasswordChange({ entry: null, access: access({ isAdmin: true }) })).toEqual({
      kind: 'skip',
      reason: 'no-entry',
    });
  });

  test('an entry without permission is skipped', () => {
    expect(planLdapPasswordChange({ entry, access: access({ hasRequest: false }) })).toEqual({
      kind: 'skip',
      reason: 'forbidden',
    });
  });

  test('an entry with permission is the modify target', () => {
    expect(planLdapPasswordChange({ entry, access: access({ isAdmin: true }) })).toEqual({
      kind: 'modify',
      dn: entry.dn,
    });
  });
});

describe('resolveLdapPasswordModify (res_company_ldap.py:281-291)', () => {
  test('only a successful modify reports a change', () => {
    expect(resolveLdapPasswordModify('success')).toBe(true);
    expect(resolveLdapPasswordModify('invalid-credentials')).toBe(false);
    expect(resolveLdapPasswordModify('ldap-error')).toBe(false);
  });
});

describe('ldapPasswordModify (res_company_ldap.py:284)', () => {
  test('replaces userPassword with the UTF-8 encoded password', () => {
    const [change] = ldapPasswordModify('bar');
    expect(change.operation).toBe('replace');
    expect(change.attribute).toBe('userPassword');
    expect(Array.from(change.value)).toEqual([98, 97, 114]);
  });

  test('non-ASCII passwords are UTF-8 encoded', () => {
    const [change] = ldapPasswordModify('é');
    expect(Array.from(change.value)).toEqual([0xc3, 0xa9]);
  });
});
