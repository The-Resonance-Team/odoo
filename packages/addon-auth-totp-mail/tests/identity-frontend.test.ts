import { describe, expect, test } from 'bun:test';

import {
  normalizeTotpMailCredential,
  pythonInt,
  shouldRequestTotpMailCode,
  TOTP_MAIL_AUTH_METHOD,
  totpMailAuthMethodTemplates,
  totpMailSendErrorMessage,
  TotpMailError,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp_mail/models/ir_http.py
// _check_identity :9-15 and static/src/services/check_identity/check_identity.js
// (pinned 67611077d3ee). The JS is not unit-tested in Odoo (totp_flow.js is a
// tour), so the cases derive from the source.

describe('_check_identity (ir_http.py:9-15)', () => {
  test('strips whitespace from a mail code', () => {
    expect(normalizeTotpMailCredential({ type: 'totp_mail', token: '12 34 56' })).toEqual({
      type: 'totp_mail',
      token: 123456,
    });
    expect(TOTP_MAIL_AUTH_METHOD).toBe('totp_mail');
  });

  test('leaves other credentials untouched', () => {
    const credential = { type: 'totp', token: '12 34 56' };
    expect(normalizeTotpMailCredential(credential)).toBe(credential);
  });

  test('int() accepts a sign and underscores between digits', () => {
    expect(pythonInt('+1_000')).toBe(1000);
    expect(pythonInt('-42')).toBe(-42);
  });

  test('int() rejects what Python rejects', () => {
    for (const text of ['12 34', '', '1.2', '0x10', '_1', '1_']) {
      expect(() => pythonInt(text)).toThrow(TotpMailError);
    }
  });
});

describe('check_identity.js patch', () => {
  test('registers the mail templates next to the existing methods', () => {
    expect(totpMailAuthMethodTemplates()).toEqual({
      form: 'auth_totp_mail.CheckIdentityFormTOTPMail',
      linkString: 'auth_totp_mail.CheckIdentityLinkStringTOTPMail',
    });
  });

  test('requests a code only for the mail method', () => {
    expect(shouldRequestTotpMailCode('totp_mail')).toBe(true);
    expect(shouldRequestTotpMailCode('totp')).toBe(false);
    expect(shouldRequestTotpMailCode(undefined)).toBe(false);
  });

  test('the server error message wins', () => {
    expect(totpMailSendErrorMessage({ data: { message: 'Too many mails' } })).toBe(
      'Too many mails',
    );
  });

  test('the fallback when the error has no data', () => {
    expect(totpMailSendErrorMessage(null)).toBe('The code could not be sent by email');
    expect(totpMailSendErrorMessage({})).toBe('The code could not be sent by email');
  });

  test('data without a message yields undefined, as the source assigns it unchecked', () => {
    expect(totpMailSendErrorMessage({ data: {} })).toBeUndefined();
  });
});
