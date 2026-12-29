import { describe, expect, test } from 'bun:test';

import {
  OUTLOOK_SMTP_AUTHENTICATION_INFO,
  computeFromFilterOnchange,
  computeSmtpAuthenticationInfo,
  computeSmtpAuthenticationOnchange,
  getPersonalMailServerLimit,
  shouldRunEncryptionOnchange,
  usesOutlookSmtpLogin,
  validateOutlookMailServer,
} from '../index';

// Source: ir_mail_server.py:19-97.

describe('computeSmtpAuthenticationInfo (ir_mail_server.py:19-26)', () => {
  test('Outlook gets its own text, others the base text', () => {
    expect(computeSmtpAuthenticationInfo('outlook', 'base')).toBe(OUTLOOK_SMTP_AUTHENTICATION_INFO);
    expect(computeSmtpAuthenticationInfo('login', 'base')).toBe('base');
  });

  test('the Outlook text is the exact Odoo string', () => {
    expect(OUTLOOK_SMTP_AUTHENTICATION_INFO).toBe(
      'Connect your Outlook account with the OAuth Authentication process.  \nBy default, only a user with a matching email address will be able to use this server. To extend its use, you should set a "mail.default.from" system parameter.',
    );
  });
});

describe('shouldRunEncryptionOnchange (ir_mail_server.py:52-57)', () => {
  test('skips the base onchange for Outlook only', () => {
    expect(shouldRunEncryptionOnchange('outlook')).toBe(false);
    expect(shouldRunEncryptionOnchange('login')).toBe(true);
  });
});

describe('computeSmtpAuthenticationOnchange (ir_mail_server.py:59-69)', () => {
  test('Outlook forces the Outlook host, strict STARTTLS and 587', () => {
    expect(computeSmtpAuthenticationOnchange('outlook')).toEqual({
      kind: 'outlook',
      smtpHost: 'smtp.outlook.com',
      smtpEncryption: 'starttls_strict',
      smtpPort: 587,
    });
  });

  test('another authentication clears the Outlook tokens', () => {
    expect(computeSmtpAuthenticationOnchange('login')).toEqual({
      kind: 'reset-tokens',
      microsoftOutlookRefreshToken: false,
      microsoftOutlookAccessToken: false,
      microsoftOutlookAccessTokenExpiration: false,
    });
  });
});

describe('computeFromFilterOnchange (ir_mail_server.py:70-74)', () => {
  test('an Outlook server filters on its username', () => {
    expect(computeFromFilterOnchange('outlook', 'me@outlook.com')).toEqual({
      kind: 'set',
      fromFilter: 'me@outlook.com',
    });
  });

  test('other servers are untouched', () => {
    expect(computeFromFilterOnchange('login', 'me@outlook.com')).toEqual({ kind: 'none' });
  });
});

describe('validateOutlookMailServer (ir_mail_server.py:28-50)', () => {
  const valid = {
    name: 'Outlook',
    smtpPass: '',
    smtpEncryption: 'starttls_strict',
    smtpUser: 'me@outlook.com',
  };

  test('a complete Outlook server is valid', () => {
    expect(validateOutlookMailServer(valid)).toEqual({ valid: true });
    expect(validateOutlookMailServer({ ...valid, smtpEncryption: 'starttls' })).toEqual({
      valid: true,
    });
  });

  test('the password must be empty', () => {
    expect(validateOutlookMailServer({ ...valid, smtpPass: 'secret' })).toEqual({
      valid: false,
      message:
        'Please leave the password field empty for Outlook mail server “Outlook”. The OAuth process does not require it',
    });
  });

  test('the connection security must be STARTTLS', () => {
    expect(validateOutlookMailServer({ ...valid, smtpEncryption: 'ssl' })).toEqual({
      valid: false,
      message:
        'Incorrect Connection Security for Outlook mail server “Outlook”. Please set it to "TLS (STARTTLS)".',
    });
  });

  test('the username is required', () => {
    expect(validateOutlookMailServer({ ...valid, smtpUser: null })).toEqual({
      valid: false,
      message:
        'Please fill the "Username" field with your Outlook/Office365 username (your email address). This should be the same account as the one used for the Outlook OAuthentication Token.',
    });
  });
});

describe('usesOutlookSmtpLogin (ir_mail_server.py:75-83)', () => {
  test('only one Outlook server uses XOAUTH2', () => {
    expect(usesOutlookSmtpLogin(1, 'outlook')).toBe(true);
    expect(usesOutlookSmtpLogin(2, 'outlook')).toBe(false);
    expect(usesOutlookSmtpLogin(1, 'login')).toBe(false);
  });
});

describe('getPersonalMailServerLimit (ir_mail_server.py:85-97)', () => {
  test('Outlook uses the configured limit or 10', () => {
    expect(getPersonalMailServerLimit('outlook', 3)).toBe(3);
    expect(getPersonalMailServerLimit('outlook', 0)).toBe(10);
    expect(getPersonalMailServerLimit('outlook', null)).toBe(10);
  });

  test('other servers defer to base', () => {
    expect(getPersonalMailServerLimit('login', 3)).toBeNull();
  });
});
