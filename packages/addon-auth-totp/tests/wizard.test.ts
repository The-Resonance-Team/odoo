import { describe, expect, test } from 'bun:test';

import {
  TOTP_ALREADY_ENABLED_MESSAGE,
  TOTP_ENABLE_SELF_ONLY_MESSAGE,
  TOTP_ENABLED_MESSAGE,
  TOTP_NUMERIC_CODE_MESSAGE,
  TOTP_VERIFICATION_FAILED_MESSAGE,
  TotpError,
  buildTotpDisabledAction,
  formatTotpDisabledMessage,
  parseVerificationCode,
  planTotpEnable,
  planTotpEnableWizard,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp/wizard/auth_totp_wizard.py:57-74
// and odoo-old/addons/auth_totp/models/res_users.py:154-205
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('parseVerificationCode (wizard:59-62)', () => {
  test('int(compress(code)): whitespace is removed and the rest parsed', () => {
    expect(parseVerificationCode(' 123 456 ')).toBe(123456);
    expect(parseVerificationCode('0012')).toBe(12);
    expect(parseVerificationCode('+12')).toBe(12);
    expect(parseVerificationCode('1_0')).toBe(10);
  });

  test('an empty or non-numeric code is the ValueError', () => {
    expect(parseVerificationCode('')).toBeNull();
    expect(parseVerificationCode('   ')).toBeNull();
    expect(parseVerificationCode('abc')).toBeNull();
    expect(parseVerificationCode('1__0')).toBeNull();
    expect(parseVerificationCode(null)).toBeNull();
    expect(parseVerificationCode(undefined)).toBeNull();
  });
});

describe('planTotpEnableWizard (res_users.py:181-196)', () => {
  test('only for yourself and only while disabled', () => {
    expect(planTotpEnableWizard({ isSelf: false, totpEnabled: false })).toEqual({
      kind: 'reject',
      message: TOTP_ENABLE_SELF_ONLY_MESSAGE,
    });
    expect(planTotpEnableWizard({ isSelf: true, totpEnabled: true })).toEqual({
      kind: 'reject',
      message: TOTP_ALREADY_ENABLED_MESSAGE,
    });
    expect(planTotpEnableWizard({ isSelf: true, totpEnabled: false })).toEqual({ kind: 'create' });
  });
});

describe('planTotpEnable (wizard:57-74)', () => {
  test('a valid code returns the success notification', () => {
    expect(
      planTotpEnable({
        contextCode: '287082',
        secret: SECRET,
        totpEnabled: false,
        isSelf: true,
        now: 59,
      }),
    ).toEqual({
      kind: 'enabled',
      action: {
        type: 'ir.actions.client',
        tag: 'display_notification',
        params: {
          type: 'success',
          message: TOTP_ENABLED_MESSAGE,
          next: { type: 'ir.actions.act_window_close' },
        },
      },
    });
  });

  test('a non-numeric code is rejected before any check', () => {
    expect(
      planTotpEnable({
        contextCode: 'not-a-code',
        secret: SECRET,
        totpEnabled: false,
        isSelf: true,
        now: 59,
      }),
    ).toEqual({ kind: 'rejected', message: TOTP_NUMERIC_CODE_MESSAGE });
  });

  test('a wrong code is rejected', () => {
    expect(
      planTotpEnable({
        contextCode: '969429',
        secret: SECRET,
        totpEnabled: false,
        isSelf: true,
        now: 59,
      }),
    ).toEqual({ kind: 'rejected', message: TOTP_VERIFICATION_FAILED_MESSAGE });
  });

  test('a malformed secret still raises', () => {
    try {
      planTotpEnable({
        contextCode: '123456',
        secret: 'abc',
        totpEnabled: false,
        isSelf: true,
        now: 59,
      });
      throw new Error('expected a TotpError');
    } catch (error) {
      expect((error as TotpError).code).toBe('invalid-secret');
    }
  });
});

describe('disable notification (res_users.py:171-179)', () => {
  test('the message joins the user names', () => {
    expect(formatTotpDisabledMessage(['Admin', 'Bob'])).toBe(
      'Two-factor authentication disabled for the following user(s): Admin, Bob',
    );
    expect(buildTotpDisabledAction(['Admin'])).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'warning',
        message: 'Two-factor authentication disabled for the following user(s): Admin',
        next: { type: 'ir.actions.act_window_close' },
      },
    });
  });
});
