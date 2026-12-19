import { describe, expect, test } from 'bun:test';

import {
  computeUserState,
  formatInvitedUsers,
  planWebCreateUsers,
  selectInactiveWebCreateUsers,
  unregisteredReminderWindow,
  type WebCreateUserCandidate,
} from '../index';

// Source: odoo-old/addons/auth_signup/models/res_users.py:39-42, 269-305
// (Odoo 20 @ 67611077d3ee).

describe('computeUserState (res_users.py:39-42)', () => {
  test('inactive wins, then a login date, else invited', () => {
    const loginDate = new Date('2024-01-01T10:00:00Z');
    expect(computeUserState({ active: false, loginDate })).toBe('inactive');
    expect(computeUserState({ active: true, loginDate })).toBe('active');
    expect(computeUserState({ active: true, loginDate: null })).toBe('new');
  });
});

describe('web_create_users (res_users.py:298-305)', () => {
  const users: WebCreateUserCandidate[] = [
    { id: 1, state: 'new', login: 'a@example.com', email: 'a@example.com' },
    { id: 2, state: 'new', login: 'b', email: 'b@example.com' },
    { id: 3, state: 'active', login: 'c@example.com', email: 'c@example.com' },
    { id: 4, state: 'new', login: 'd', email: null },
  ];

  test('selects invited users by login or email', () => {
    expect(selectInactiveWebCreateUsers(users, ['a@example.com']).map((user) => user.id)).toEqual([
      1,
    ]);
    expect(selectInactiveWebCreateUsers(users, ['b@example.com']).map((user) => user.id)).toEqual([
      2,
    ]);
    expect(selectInactiveWebCreateUsers(users, ['c@example.com'])).toEqual([]);
    expect(selectInactiveWebCreateUsers(users, ['d']).map((user) => user.id)).toEqual([4]);
  });

  test('creates only emails without an invited user', () => {
    expect(
      planWebCreateUsers(
        ['a@example.com', 'new@example.com', 'a@example.com'],
        [{ id: 1, email: 'a@example.com' }],
      ),
    ).toEqual({
      newEmails: ['new@example.com'],
      inactiveUserIds: [1],
      resetInactiveUsers: true,
    });
  });

  test('without invited users every email is new and no mail is sent', () => {
    expect(planWebCreateUsers(['a', 'b', 'a'], [])).toEqual({
      newEmails: ['a', 'b'],
      inactiveUserIds: [],
      resetInactiveUsers: false,
    });
  });
});

describe('send_unregistered_user_reminder values (res_users.py:269-296)', () => {
  test('the window is [today - after_days, + 1 day)', () => {
    const today = new Date('2024-06-10T12:00:00Z');
    const { min, max } = unregisteredReminderWindow(5, today);
    expect(min.toISOString()).toBe('2024-06-05T12:00:00.000Z');
    expect(max.toISOString()).toBe('2024-06-06T12:00:00.000Z');
  });

  test('invited users are labelled name (login)', () => {
    expect(
      formatInvitedUsers([
        { name: 'Marc', login: 'marc' },
        { name: null, login: 'x' },
      ]),
    ).toEqual(['Marc (marc)', ' (x)']);
  });
});
