import { describe, expect, test } from 'bun:test';

import {
  buildLdapIdentityCheck,
  isIdentityCheckFresh,
  planLdapAuthentication,
  resolveLdapBind,
  sameIdentityCheckEntry,
  type LdapIdentityCheckEntry,
  type SelectedLdapEntry,
} from '../index';

// Source: odoo-old/addons/auth_ldap/models/res_company_ldap.py:15-17, 141-177, 269-278.

const entry: SelectedLdapEntry = {
  dn: 'uid=demo,dc=example,dc=org',
  attributes: { cn: ['demo'] },
};

const identityEntry: LdapIdentityCheckEntry = {
  db: 'odoo',
  ldap_id: 4,
  dn: entry.dn,
};

describe('planLdapAuthentication (res_company_ldap.py:155-160)', () => {
  test('a blank password is refused first (RFC 4513 6.3.1)', () => {
    expect(planLdapAuthentication({ password: '', entry })).toEqual({
      kind: 'skip',
      reason: 'empty-password',
    });
    expect(planLdapAuthentication({ password: null, entry })).toEqual({
      kind: 'skip',
      reason: 'empty-password',
    });
    expect(planLdapAuthentication({ password: undefined, entry: null })).toEqual({
      kind: 'skip',
      reason: 'empty-password',
    });
  });

  test('a non-blank password with no entry does not bind', () => {
    expect(planLdapAuthentication({ password: 'secret', entry: null })).toEqual({
      kind: 'skip',
      reason: 'no-entry',
    });
  });

  test('a non-blank password and an entry bind on the entry dn', () => {
    expect(planLdapAuthentication({ password: 'secret', entry })).toEqual({
      kind: 'bind',
      request: { dn: entry.dn, password: 'secret' },
      entry,
    });
  });

  test('whitespace is not blank', () => {
    expect(planLdapAuthentication({ password: ' ', entry }).kind).toBe('bind');
  });
});

describe('resolveLdapBind (res_company_ldap.py:161-177)', () => {
  const plan = planLdapAuthentication({ password: 'secret', entry });

  test('a successful bind returns the entry', () => {
    expect(resolveLdapBind({ plan, outcome: 'success' })).toEqual({
      kind: 'authenticated',
      entry,
      identityCheck: null,
    });
  });

  test('a successful bind carries the identity check when one was built', () => {
    const identityCheck = buildLdapIdentityCheck({
      db: 'odoo',
      ldapId: 4,
      dn: entry.dn,
      now: 1234.5,
    });
    expect(resolveLdapBind({ plan, outcome: 'success', identityCheck })).toEqual({
      kind: 'authenticated',
      entry,
      identityCheck,
    });
  });

  test('invalid credentials and other LDAP errors are rejected', () => {
    expect(resolveLdapBind({ plan, outcome: 'invalid-credentials' })).toEqual({
      kind: 'rejected',
      reason: 'invalid-credentials',
    });
    expect(resolveLdapBind({ plan, outcome: 'ldap-error' })).toEqual({
      kind: 'rejected',
      reason: 'ldap-error',
    });
  });

  test('a skipped plan is rejected with its reason whatever the outcome', () => {
    const skip = planLdapAuthentication({ password: '', entry });
    expect(resolveLdapBind({ plan: skip, outcome: 'success' })).toEqual({
      kind: 'rejected',
      reason: 'empty-password',
    });
  });
});

describe('identity check values (res_company_ldap.py:15-17, 170-176)', () => {
  test('the session stores the time and the database, configuration and dn', () => {
    expect(buildLdapIdentityCheck({ db: 'odoo', ldapId: 4, dn: entry.dn, now: 99.25 })).toEqual({
      last: 99.25,
      entry: identityEntry,
    });
  });

  test('entries are equal only with the same keys and values', () => {
    expect(sameIdentityCheckEntry(identityEntry, { ...identityEntry })).toBe(true);
    expect(sameIdentityCheckEntry(null, identityEntry)).toBe(false);
    expect(sameIdentityCheckEntry(undefined, identityEntry)).toBe(false);
    expect(sameIdentityCheckEntry({ ...identityEntry, db: 'other' }, identityEntry)).toBe(false);
    expect(sameIdentityCheckEntry({ ...identityEntry, ldap_id: 5 }, identityEntry)).toBe(false);
    expect(sameIdentityCheckEntry({ ...identityEntry, dn: 'uid=x' }, identityEntry)).toBe(false);
    const withExtra = { ...identityEntry, extra: true } as LdapIdentityCheckEntry;
    expect(sameIdentityCheckEntry(withExtra, identityEntry)).toBe(false);
  });

  test('freshness is strictly after now minus the timeout', () => {
    expect(isIdentityCheckFresh({ last: 401, now: 1000 })).toBe(true);
    expect(isIdentityCheckFresh({ last: 400, now: 1000 })).toBe(false);
    expect(isIdentityCheckFresh({ last: 399, now: 1000 })).toBe(false);
  });

  test('a missing time counts as zero and is stale', () => {
    expect(isIdentityCheckFresh({ last: null, now: 1000 })).toBe(false);
    expect(isIdentityCheckFresh({ last: undefined, now: 1000 })).toBe(false);
  });

  test('the timeout can be overridden', () => {
    expect(isIdentityCheckFresh({ last: 950, now: 1000, timeout: 60 })).toBe(true);
    expect(isIdentityCheckFresh({ last: 900, now: 1000, timeout: 60 })).toBe(false);
  });
});
