import { describe, expect, test } from 'bun:test';

import { PORTAL_SECURITY_URL, getTotpInviteUrl } from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp_portal/models/res_users.py:10-14
// _is_internal is has_group('base.group_user')
// (odoo/addons/base/models/res_users.py:1276-1278).

describe('getTotpInviteUrl', () => {
  test('a non-internal user is sent to the portal security page', () => {
    expect(getTotpInviteUrl(false, '/odoo/action-auth_totp_mail')).toBe('/my/security');
  });

  test('an internal user keeps the URL resolved through super()', () => {
    expect(getTotpInviteUrl(true, '/odoo/action-auth_totp_mail')).toBe(
      '/odoo/action-auth_totp_mail',
    );
  });

  test('the portal security URL is the source constant', () => {
    expect(PORTAL_SECURITY_URL).toBe('/my/security');
  });
});
