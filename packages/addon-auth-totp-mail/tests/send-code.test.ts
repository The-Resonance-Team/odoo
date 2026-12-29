import { describe, expect, test } from 'bun:test';

import {
  buildTotpMailCodeContext,
  buildTotpMailCodeEmailValues,
  checkTotpMailRecipient,
  planWebTotp,
  TOTP_MAIL_PRE_AUTH_REQUIRED,
  TotpMailError,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp_mail/models/res_users.py (pinned
// 67611077d3ee) _send_totp_mail_code :178-212 and controllers/home.py
// web_totp :11-33. Template rendering, geoip and mailing are the caller's.
// test_auth_signup and test_totp are HTTP tours, so the cases derive from the
// source.

describe('_send_totp_mail_code (res_users.py:178-212)', () => {
  test('a user with an e-mail can receive a code', () => {
    expect(() => checkTotpMailRecipient('ann@example.com', 'Ann')).not.toThrow();
  });

  test('a user without an e-mail is refused', () => {
    try {
      checkTotpMailRecipient('', 'Ann');
      throw new Error('expected a refusal');
    } catch (error) {
      expect(error).toBeInstanceOf(TotpMailError);
      expect((error as TotpMailError).code).toBe('no-email');
      expect((error as Error).message).toBe('Cannot send email: user Ann has no email address.');
    }
  });

  test('the template context capitalizes the device and browser', () => {
    expect(
      buildTotpMailCodeContext({
        platform: 'mac os',
        browser: 'CHROME',
        ip: '10.0.0.1',
        city: 'Brussels',
        countryName: 'Belgium',
      }),
    ).toEqual({
      location: 'Brussels, Belgium',
      device: 'Mac os',
      browser: 'Chrome',
      ip: '10.0.0.1',
    });
  });

  test('without a city the location is null, and missing fields are null', () => {
    expect(buildTotpMailCodeContext({ ip: '10.0.0.1' })).toEqual({
      location: null,
      device: null,
      browser: null,
      ip: '10.0.0.1',
    });
  });

  test('the forced mail values', () => {
    expect(buildTotpMailCodeEmailValues('ann@example.com')).toEqual({
      email_to: 'ann@example.com',
      email_cc: false,
      auto_delete: true,
      recipient_ids: [],
      partner_ids: [],
      scheduled_date: false,
    });
  });
});

describe('controllers/home.py web_totp (:11-33)', () => {
  test('a redirection or another MFA method passes through', () => {
    expect(planWebTotp({ statusCode: 302, mfaType: 'totp_mail' })).toEqual({
      action: 'passthrough',
    });
    expect(planWebTotp({ statusCode: 200, mfaType: 'totp', preUid: 7, sessionUid: null })).toEqual({
      action: 'passthrough',
    });
  });

  test('the mail method needs a session still in pre-authentication', () => {
    expect(
      planWebTotp({ statusCode: 200, mfaType: 'totp_mail', preUid: null, sessionUid: null }),
    ).toEqual({ action: 'deny', message: TOTP_MAIL_PRE_AUTH_REQUIRED });
    expect(
      planWebTotp({ statusCode: 200, mfaType: 'totp_mail', preUid: 7, sessionUid: 7 }),
    ).toEqual({ action: 'deny', message: TOTP_MAIL_PRE_AUTH_REQUIRED });
    expect(TOTP_MAIL_PRE_AUTH_REQUIRED).toBe(
      'The user must still be in the pre-authentication phase',
    );
  });

  test('otherwise the code mail is sent', () => {
    expect(
      planWebTotp({ statusCode: 200, mfaType: 'totp_mail', preUid: 7, sessionUid: null }),
    ).toEqual({ action: 'send-code' });
  });
});
