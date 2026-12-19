import { describe, expect, test } from 'bun:test';

import {
  GMAIL_SERVER_TYPE_INFO,
  computeServerTypeInfo,
  computeServerTypeOnchange,
  getGmailConnectionType,
  usesGmailImapLogin,
  validateGmailFetchmailServer,
} from '../index';

// Source: fetchmail_server.py:14-59.

describe('computeServerTypeInfo (fetchmail_server.py:14-20)', () => {
  test('Gmail gets its own text, others the base text', () => {
    expect(computeServerTypeInfo('gmail', 'base')).toBe(GMAIL_SERVER_TYPE_INFO);
    expect(computeServerTypeInfo('imap', 'base')).toBe('base');
  });

  test('the Gmail text is the exact Odoo string', () => {
    expect(GMAIL_SERVER_TYPE_INFO).toBe(
      'Connect your Gmail account with the OAuth Authentication process. \nYou will be redirected to the Gmail login page where you will need to accept the permission.',
    );
  });
});

describe('validateGmailFetchmailServer (fetchmail_server.py:22-26)', () => {
  test('a Gmail incoming server requires SSL', () => {
    expect(
      validateGmailFetchmailServer({ name: 'Incoming', serverType: 'gmail', isSsl: false }),
    ).toEqual({ valid: false, message: 'SSL is required for server “Incoming”.' });
  });

  test('SSL and other server types are valid', () => {
    expect(
      validateGmailFetchmailServer({ name: 'Incoming', serverType: 'gmail', isSsl: true }),
    ).toEqual({ valid: true });
    expect(
      validateGmailFetchmailServer({ name: 'Incoming', serverType: 'pop', isSsl: false }),
    ).toEqual({ valid: true });
  });
});

describe('computeServerTypeOnchange (fetchmail_server.py:28-39)', () => {
  test('Gmail forces IMAP over SSL on 993', () => {
    expect(computeServerTypeOnchange('gmail')).toEqual({
      kind: 'gmail',
      server: 'imap.gmail.com',
      isSsl: true,
      port: 993,
    });
  });

  test('another type clears the Gmail tokens', () => {
    expect(computeServerTypeOnchange('pop')).toEqual({
      kind: 'reset-tokens',
      googleGmailRefreshToken: false,
      googleGmailAccessToken: false,
      googleGmailAccessTokenExpiration: false,
    });
  });
});

describe('getGmailConnectionType (fetchmail_server.py:54-59)', () => {
  test('Gmail always uses IMAP, others defer to the base', () => {
    expect(getGmailConnectionType('gmail')).toBe('imap');
    expect(getGmailConnectionType('pop')).toBeNull();
  });
});

describe('usesGmailImapLogin (fetchmail_server.py:41-52)', () => {
  test('only Gmail uses XOAUTH2', () => {
    expect(usesGmailImapLogin('gmail')).toBe(true);
    expect(usesGmailImapLogin('imap')).toBe(false);
  });
});
