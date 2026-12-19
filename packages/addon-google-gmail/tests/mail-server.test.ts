import { describe, expect, test } from 'bun:test';

import {
  GMAIL_SMTP_AUTHENTICATION_INFO,
  computeFromFilterOnchange,
  computeSmtpAuthenticationInfo,
  computeSmtpAuthenticationOnchange,
  shouldRunEncryptionOnchange,
  usesGmailSmtpLogin,
  validateGmailMailServer,
} from '../index';

// Source: ir_mail_server.py:20-78.

describe('computeSmtpAuthenticationInfo (ir_mail_server.py:20-26)', () => {
  test('Gmail gets its own text, others the base text', () => {
    expect(computeSmtpAuthenticationInfo('gmail', 'base')).toBe(GMAIL_SMTP_AUTHENTICATION_INFO);
    expect(computeSmtpAuthenticationInfo('login', 'base')).toBe('base');
  });

  test('the Gmail text is the exact Odoo string', () => {
    expect(GMAIL_SMTP_AUTHENTICATION_INFO).toBe(
      'Connect your Gmail account with the OAuth Authentication process.  \nBy default, only a user with a matching email address will be able to use this server. To extend its use, you should set a "mail.default.from" system parameter.',
    );
  });
});

describe('shouldRunEncryptionOnchange (ir_mail_server.py:28-33)', () => {
  test('skips the base onchange for Gmail only', () => {
    expect(shouldRunEncryptionOnchange('gmail')).toBe(false);
    expect(shouldRunEncryptionOnchange('login')).toBe(true);
  });
});

describe('computeSmtpAuthenticationOnchange (ir_mail_server.py:35-44)', () => {
  test('Gmail forces the Google host, strict STARTTLS and 587', () => {
    expect(computeSmtpAuthenticationOnchange('gmail')).toEqual({
      kind: 'gmail',
      smtpHost: 'smtp.gmail.com',
      smtpEncryption: 'starttls_strict',
      smtpPort: 587,
    });
  });

  test('another authentication clears the Gmail tokens', () => {
    expect(computeSmtpAuthenticationOnchange('login')).toEqual({
      kind: 'reset-tokens',
      googleGmailRefreshToken: false,
      googleGmailAccessToken: false,
      googleGmailAccessTokenExpiration: false,
    });
  });
});

describe('computeFromFilterOnchange (ir_mail_server.py:46-50)', () => {
  test('a Gmail server filters on its username', () => {
    expect(computeFromFilterOnchange('gmail', 'me@gmail.com')).toEqual({
      kind: 'set',
      fromFilter: 'me@gmail.com',
    });
  });

  test('other servers are untouched', () => {
    expect(computeFromFilterOnchange('login', 'me@gmail.com')).toEqual({ kind: 'none' });
  });
});

describe('validateGmailMailServer (ir_mail_server.py:52-69)', () => {
  const valid = {
    name: 'Gmail',
    smtpPass: '',
    smtpEncryption: 'starttls_strict',
    smtpUser: 'me@gmail.com',
  };

  test('a complete Gmail server is valid', () => {
    expect(validateGmailMailServer(valid)).toEqual({ valid: true });
    expect(validateGmailMailServer({ ...valid, smtpEncryption: 'starttls' })).toEqual({
      valid: true,
    });
  });

  test('the password must be empty', () => {
    expect(validateGmailMailServer({ ...valid, smtpPass: 'secret' })).toEqual({
      valid: false,
      message:
        'Please leave the password field empty for Gmail mail server “Gmail”. The OAuth process does not require it',
    });
  });

  test('the connection security must be STARTTLS', () => {
    expect(validateGmailMailServer({ ...valid, smtpEncryption: 'ssl' })).toEqual({
      valid: false,
      message:
        'Incorrect Connection Security for Gmail mail server “Gmail”. Please set it to "TLS (STARTTLS)".',
    });
  });

  test('the username is required', () => {
    expect(validateGmailMailServer({ ...valid, smtpUser: null })).toEqual({
      valid: false,
      message:
        'Please fill the "Username" field with your Gmail username (your email address). This should be the same account as the one used for the Gmail OAuthentication Token.',
    });
  });
});

describe('usesGmailSmtpLogin (ir_mail_server.py:71-78)', () => {
  test('only one Gmail server uses XOAUTH2', () => {
    expect(usesGmailSmtpLogin(1, 'gmail')).toBe(true);
    expect(usesGmailSmtpLogin(2, 'gmail')).toBe(false);
    expect(usesGmailSmtpLogin(1, 'login')).toBe(false);
  });
});
