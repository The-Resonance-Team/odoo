import { describe, expect, test } from 'bun:test';

import {
  buildAccountSettingsAction,
  buildInviteEmailValues,
  buildInviteNotification,
  selectUsersToInvite,
  TOTP_INVITE_URL,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp_mail/models/res_users.py (pinned
// 67611077d3ee) :72-95. The template/view xmlids and the mail send are the
// caller's. Odoo's tests (test_totp_administration) are tours, so the cases
// derive from the source.

describe('action_totp_invite (res_users.py:86-95)', () => {
  test('only users without a TOTP secret are invited, in order', () => {
    const users = [
      { id: 1, name: 'Ann', totpSecret: 'ABC' },
      { id: 2, name: 'Bob' },
      { id: 3, name: 'Cid', totpSecret: '' },
    ];
    expect(selectUsersToInvite(users)).toEqual([
      { id: 2, name: 'Bob' },
      { id: 3, name: 'Cid', totpSecret: '' },
    ]);
  });

  test('the mail values come from the acting user', () => {
    expect(buildInviteEmailValues('"Acting User" <acting@example.com>', 12)).toEqual({
      email_from: '"Acting User" <acting@example.com>',
      author_id: 12,
    });
  });

  test('the confirmation toaster joins the invited names', () => {
    expect(buildInviteNotification(['Ann', 'Bob'])).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'info',
        sticky: false,
        message:
          'Invitation to use two-factor authentication sent for the following user(s): Ann, Bob',
      },
    });
  });

  test('an empty selection gives an empty list', () => {
    expect(buildInviteNotification([]).params.message).toBe(
      'Invitation to use two-factor authentication sent for the following user(s): ',
    );
  });
});

describe('get_totp_invite_url and action_open_my_account_settings (:72-84)', () => {
  test('the invite URL', () => {
    expect(TOTP_INVITE_URL).toBe(
      '/odoo/action-auth_totp_mail.action_activate_two_factor_authentication',
    );
  });

  test('the security settings action', () => {
    expect(buildAccountSettingsAction(501, 7)).toEqual({
      name: 'Security',
      type: 'ir.actions.act_window',
      res_model: 'res.users',
      views: [[501, 'form']],
      res_id: 7,
    });
  });
});
