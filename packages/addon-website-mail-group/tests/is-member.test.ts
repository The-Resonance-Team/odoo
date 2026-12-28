import { describe, expect, test } from 'bun:test';

import {
  GROUP_IS_MEMBER_ROUTE,
  isGroupIsMemberTokenRejected,
  normalizeGroupId,
  planGroupIsMember,
  resolveGroupIsMemberIdentity,
  usesSudoForGroupIsMember,
} from '@odoo/addon-website-mail-group';

// Odoo 20 source: odoo-old/addons/website_mail_group/controllers/main.py:11-42.
// website_mail_group has no Python unit test for this controller; the expected
// values are transcribed from the source.

describe('GROUP_IS_MEMBER_ROUTE (main.py:11)', () => {
  test('the JSON-RPC route path', () => {
    expect(GROUP_IS_MEMBER_ROUTE).toBe('/group/is_member');
  });
});

describe('normalizeGroupId (main.py:12, 14)', () => {
  test('coerces the route group_id to an integer', () => {
    expect(normalizeGroupId(5)).toBe(5);
    expect(normalizeGroupId('5')).toBe(5);
    expect(normalizeGroupId(0)).toBe(0);
    expect(normalizeGroupId('0')).toBe(0);
  });

  test('falls back to 0 for missing or invalid values', () => {
    expect(normalizeGroupId(undefined)).toBe(0);
    expect(normalizeGroupId(null)).toBe(0);
    expect(normalizeGroupId('')).toBe(0);
    expect(normalizeGroupId('abc')).toBe(0);
    expect(normalizeGroupId(1.5)).toBe(0);
  });
});

describe('isGroupIsMemberTokenRejected (main.py:20-23)', () => {
  test('a falsy token skips validation', () => {
    expect(isGroupIsMemberTokenRejected(null, false)).toBe(false);
    expect(isGroupIsMemberTokenRejected(undefined, false)).toBe(false);
    expect(isGroupIsMemberTokenRejected('', false)).toBe(false);
  });

  test('a truthy token is rejected only when it does not match', () => {
    expect(isGroupIsMemberTokenRejected('tok', false)).toBe(true);
    expect(isGroupIsMemberTokenRejected('tok', true)).toBe(false);
  });
});

describe('usesSudoForGroupIsMember (main.py:25-26)', () => {
  test('any truthy token escalates to sudo', () => {
    expect(usesSudoForGroupIsMember('tok')).toBe(true);
    expect(usesSudoForGroupIsMember('0')).toBe(true);
  });

  test('a falsy token does not escalate', () => {
    expect(usesSudoForGroupIsMember(null)).toBe(false);
    expect(usesSudoForGroupIsMember(undefined)).toBe(false);
    expect(usesSudoForGroupIsMember('')).toBe(false);
  });
});

describe('resolveGroupIsMemberIdentity (main.py:31-36)', () => {
  test('a logged-in user is identified by their normalized email and partner', () => {
    expect(
      resolveGroupIsMemberIdentity({
        isPublicUser: false,
        userEmailNormalized: 'user@example.com',
        userPartnerId: 7n,
        requestEmail: 'other@example.com',
      }),
    ).toEqual({ email: 'user@example.com', partnerId: 7n });
  });

  test('a public visitor keeps the request email and has no partner', () => {
    expect(
      resolveGroupIsMemberIdentity({
        isPublicUser: true,
        userEmailNormalized: null,
        userPartnerId: null,
        requestEmail: 'visitor@example.com',
      }),
    ).toEqual({ email: 'visitor@example.com', partnerId: null });
  });

  test('a public visitor with no email keeps a null email', () => {
    expect(
      resolveGroupIsMemberIdentity({
        isPublicUser: true,
        userEmailNormalized: null,
        userPartnerId: null,
        requestEmail: null,
      }),
    ).toEqual({ email: null, partnerId: null });
  });
});

describe('planGroupIsMember (group_is_member, main.py:12-42)', () => {
  const base = {
    groupExists: true,
    token: null as string | null,
    tokenMatches: false,
    hasReadAccess: true,
    isPublicUser: true,
    userEmailNormalized: null as string | null,
    userPartnerId: null as bigint | null,
    requestEmail: 'visitor@example.com' as string | null,
    member: null as { email: string | null } | null,
  };

  test('returns null when the group does not exist', () => {
    expect(planGroupIsMember({ ...base, groupExists: false })).toBeNull();
  });

  test('returns null when a truthy token does not match', () => {
    expect(planGroupIsMember({ ...base, token: 'bad', tokenMatches: false })).toBeNull();
  });

  test('a matching token is accepted (sudo escalation is the caller concern)', () => {
    expect(
      planGroupIsMember({
        ...base,
        token: 'good',
        tokenMatches: true,
        member: { email: 'member@example.com' },
      }),
    ).toEqual({ is_member: true, email: 'member@example.com' });
  });

  test('returns null when read access is denied', () => {
    expect(planGroupIsMember({ ...base, hasReadAccess: false })).toBeNull();
  });

  test('a public non-member gets is_member false and the request email', () => {
    expect(planGroupIsMember(base)).toEqual({
      is_member: false,
      email: 'visitor@example.com',
    });
  });

  test('a public member gets is_member true and the member email', () => {
    expect(
      planGroupIsMember({
        ...base,
        member: { email: 'member@example.com' },
      }),
    ).toEqual({ is_member: true, email: 'member@example.com' });
  });

  test('a logged-in user uses their normalized email and partner identity', () => {
    expect(
      planGroupIsMember({
        ...base,
        isPublicUser: false,
        userEmailNormalized: 'user@example.com',
        userPartnerId: 42n,
        requestEmail: 'spoofed@example.com',
        member: null,
      }),
    ).toEqual({ is_member: false, email: 'user@example.com' });
  });

  test('a logged-in member returns the member email, not the user email', () => {
    expect(
      planGroupIsMember({
        ...base,
        isPublicUser: false,
        userEmailNormalized: 'user@example.com',
        userPartnerId: 42n,
        requestEmail: null,
        member: { email: 'member-record@example.com' },
      }),
    ).toEqual({ is_member: true, email: 'member-record@example.com' });
  });

  test('a found member with a null email keeps is_member true and null email', () => {
    expect(planGroupIsMember({ ...base, member: { email: null } })).toEqual({
      is_member: true,
      email: null,
    });
  });

  test('a public request with no email and no member returns null email', () => {
    expect(planGroupIsMember({ ...base, requestEmail: null, member: null })).toEqual({
      is_member: false,
      email: null,
    });
  });

  test('a falsy token does not reject even when tokenMatches is false', () => {
    expect(planGroupIsMember({ ...base, token: '', tokenMatches: false })).toEqual({
      is_member: false,
      email: 'visitor@example.com',
    });
  });
});
