import { describe, expect, test } from 'bun:test';

import {
  classifyDevicesByUser,
  computeSuggest2fa,
  deviceRemovedContent,
  SECURITY_UPDATE_2FA_ACTIVATED,
  SECURITY_UPDATE_2FA_DEACTIVATED,
  SECURITY_UPDATE_NEW_CONNECTION,
  securityUpdateForTotpSecret,
  shouldNotifyNewConnection,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp_mail/models/{res_users,
// auth_totp_device}.py (pinned 67611077d3ee). Odoo tests:
// test_notify_security_update_totp.py asserts the subjects
// 'Security Update: 2FA Activated'/'Deactivated' on a totp_secret write and
// 'Security Update: Device Removed' when the user's devices are revoked.

describe('res.users.write totp_secret notification (res_users.py:12-29)', () => {
  test('setting a secret sends the activation mail', () => {
    expect(securityUpdateForTotpSecret({ totp_secret: 'ABCD' })).toEqual({
      ...SECURITY_UPDATE_2FA_ACTIVATED,
      suggest2fa: false,
    });
    expect(securityUpdateForTotpSecret({ totp_secret: 'ABCD' })?.subject).toBe(
      'Security Update: 2FA Activated',
    );
  });

  test('clearing it sends the deactivation mail', () => {
    expect(securityUpdateForTotpSecret({ totp_secret: null })).toEqual({
      ...SECURITY_UPDATE_2FA_DEACTIVATED,
      suggest2fa: false,
    });
    expect(securityUpdateForTotpSecret({ totp_secret: '' })?.subject).toBe(
      'Security Update: 2FA Deactivated',
    );
  });

  test('a write without totp_secret notifies nothing', () => {
    expect(securityUpdateForTotpSecret({ name: 'Ann' })).toBeNull();
  });
});

describe('_notify_security_setting_update_prepare_values (res_users.py:61-70)', () => {
  test('suggests 2FA only when requested and not enabled', () => {
    expect(computeSuggest2fa(true, false)).toBe(true);
    expect(computeSuggest2fa(true, true)).toBe(false);
    expect(computeSuggest2fa(false, false)).toBe(false);
  });
});

describe('_notify_security_new_connection (res_users.py:42-59)', () => {
  test('alerts for a new device', () => {
    expect(
      shouldNotifyNewConnection({
        hasRequest: true,
        email: 'ann@example.com',
        mfaType: 'totp',
        trustedDevice: false,
      }),
    ).toBe(true);
  });

  test('no alert for a trusted device', () => {
    expect(
      shouldNotifyNewConnection({
        hasRequest: true,
        email: 'ann@example.com',
        mfaType: 'totp',
        trustedDevice: true,
      }),
    ).toBe(false);
  });

  test('no alert without a request, an e-mail or an MFA type', () => {
    expect(shouldNotifyNewConnection({ hasRequest: false, email: 'a@b.c', mfaType: 'totp' })).toBe(
      false,
    );
    expect(shouldNotifyNewConnection({ hasRequest: true, email: '', mfaType: 'totp' })).toBe(false);
    expect(shouldNotifyNewConnection({ hasRequest: true, email: 'a@b.c', mfaType: null })).toBe(
      false,
    );
  });

  test('the mail content', () => {
    expect(SECURITY_UPDATE_NEW_CONNECTION).toEqual({
      subject: 'New Connection to your Account',
      content: 'A new device was used to sign in to your account.',
    });
  });
});

describe('auth_totp.device unlink (auth_totp_device.py:8-27)', () => {
  test('groups devices by user in first-appearance order', () => {
    expect(
      classifyDevicesByUser([
        { userId: 2, name: 'Chrome' },
        { userId: 1, name: 'Firefox' },
        { userId: 2, name: 'Safari' },
      ]),
    ).toEqual([
      {
        userId: 2,
        devices: [
          { userId: 2, name: 'Chrome' },
          { userId: 2, name: 'Safari' },
        ],
      },
      { userId: 1, devices: [{ userId: 1, name: 'Firefox' }] },
    ]);
  });

  test('the removal content joins the device names', () => {
    expect(deviceRemovedContent(['Chrome', 'Firefox'])).toEqual({
      subject: 'Security Update: Device Removed',
      content: 'A trusted device has just been removed from your account: Chrome, Firefox',
    });
  });
});
