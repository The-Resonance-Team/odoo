import { describe, expect, test } from 'bun:test';

import { buildDeactivatedUserDomain, DISCUSS_REQUIRED_ERROR, planWebCreateUsers } from '../index';
import type { ContactParser, DeactivatedUser, UserDomain } from '../index';

// Source: odoo-old/addons/base_setup/models/res_users.py
// (Odoo 20 @ 67611077d3ee). parse_contact_from_email is not ported: this
// parser mirrors its simple cases (name <address>, or a bare address).

const parseContact: ContactParser = (text) => {
  const match = /^(.*?)\s*<([^>]+)>$/.exec(text);
  if (match) {
    return { name: (match[1] ?? '').trim(), email: (match[2] ?? '').toLowerCase() };
  }
  return { name: '', email: text.trim().toLowerCase() };
};

const searchReturning =
  (users: readonly DeactivatedUser[], seenDomains: UserDomain[] = []) =>
  (domain: UserDomain) => {
    seenDomains.push(domain);
    return users;
  };

describe('buildDeactivatedUserDomain (:20-22)', () => {
  test('inactive users matching a raw or normalized login, or a normalized email', () => {
    expect(buildDeactivatedUserDomain(['a@x', 'b@x'], ['a@x', 'c@x'])).toEqual([
      ['active', '=', false],
      '|',
      ['login', 'in', ['a@x', 'b@x', 'a@x', 'c@x']],
      ['email_normalized', 'in', ['a@x', 'c@x']],
    ]);
  });
});

describe('planWebCreateUsers (:13-37)', () => {
  test('without the Discuss field the call errors before searching', () => {
    const domains: UserDomain[] = [];
    const plan = planWebCreateUsers({
      emails: ['a@x'],
      hasEmailNormalizedField: false,
      parseContact,
      searchDeactivatedUsers: searchReturning(
        [{ id: 1, login: 'a@x', email: 'a@x', emailNormalized: 'a@x' }],
        domains,
      ),
    });
    expect(plan.error).toBe(DISCUSS_REQUIRED_ERROR);
    expect(plan.error).toBe('You have to install the Discuss application to use this feature.');
    expect(plan.reactivateIds).toEqual([]);
    expect(plan.done).toEqual([]);
    expect(plan.createValues).toEqual([]);
    // Odoo parses the emails (:14) but raises before the search (:20-22).
    expect(domains).toEqual([]);
  });

  test('the search receives the deactivated-user domain', () => {
    const domains: UserDomain[] = [];
    planWebCreateUsers({
      emails: ['A <a@x>'],
      hasEmailNormalizedField: true,
      parseContact,
      searchDeactivatedUsers: searchReturning([], domains),
    });
    expect(domains).toEqual([
      [
        ['active', '=', false],
        '|',
        ['login', 'in', ['A <a@x>', 'a@x']],
        ['email_normalized', 'in', ['a@x']],
      ],
    ]);
  });

  test('deactivated users are reactivated and their normalized email is done', () => {
    const plan = planWebCreateUsers({
      emails: ['Old <old@x>'],
      hasEmailNormalizedField: true,
      parseContact,
      searchDeactivatedUsers: searchReturning([
        { id: 5, login: 'old@x', email: 'old@x', emailNormalized: 'old@x' },
      ]),
    });
    expect(plan.error).toBeNull();
    expect(plan.reactivateIds).toEqual([5]);
    expect(plan.done).toEqual(['old@x']);
    expect(plan.createValues).toEqual([]);
  });

  test('a new email creates an active user with the parsed name', () => {
    const plan = planWebCreateUsers({
      emails: ['New Person <new@x>'],
      hasEmailNormalizedField: true,
      parseContact,
      searchDeactivatedUsers: searchReturning([]),
    });
    expect(plan.createValues).toEqual([
      { login: 'new@x', name: 'New Person', email: 'new@x', active: true },
    ]);
  });

  test('a bare address falls back to the normalized email as name', () => {
    const plan = planWebCreateUsers({
      emails: ['new@x'],
      hasEmailNormalizedField: true,
      parseContact,
      searchDeactivatedUsers: searchReturning([]),
    });
    expect(plan.createValues).toEqual([
      { login: 'new@x', name: 'new@x', email: 'new@x', active: true },
    ]);
  });

  test('a normalized email already done is not created again', () => {
    // The reactivated user's stored email differs from the input, so the raw
    // email is new, but its normalized form is in done.
    const plan = planWebCreateUsers({
      emails: ['x@x'],
      hasEmailNormalizedField: true,
      parseContact,
      searchDeactivatedUsers: searchReturning([
        { id: 3, login: 'other', email: 'other@x', emailNormalized: 'x@x' },
      ]),
    });
    expect(plan.reactivateIds).toEqual([3]);
    expect(plan.createValues).toEqual([]);
  });

  test('a raw email of a reactivated user is not created', () => {
    const plan = planWebCreateUsers({
      emails: ['old@x'],
      hasEmailNormalizedField: true,
      parseContact,
      searchDeactivatedUsers: searchReturning([
        { id: 5, login: 'old', email: 'old@x', emailNormalized: 'old@x' },
      ]),
    });
    expect(plan.createValues).toEqual([]);
  });

  test('duplicate raw emails create one user', () => {
    const plan = planWebCreateUsers({
      emails: ['new@x', 'new@x'],
      hasEmailNormalizedField: true,
      parseContact,
      searchDeactivatedUsers: searchReturning([]),
    });
    expect(plan.createValues).toHaveLength(1);
  });

  test('mapped keeps an empty normalized email as null', () => {
    const plan = planWebCreateUsers({
      emails: ['new@x'],
      hasEmailNormalizedField: true,
      parseContact,
      searchDeactivatedUsers: searchReturning([
        { id: 3, login: 'o', email: 'o@x', emailNormalized: null },
      ]),
    });
    expect(plan.done).toEqual([null]);
  });
});
