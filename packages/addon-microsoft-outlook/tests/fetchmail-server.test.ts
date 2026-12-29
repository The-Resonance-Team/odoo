import { describe, expect, test } from 'bun:test';

import {
  OUTLOOK_SERVER_TYPE_INFO,
  computeServerTypeInfo,
  computeServerTypeOnchange,
  getOutlookConnectionType,
  usesOutlookImapLogin,
  validateOutlookFetchmailServer,
} from '../index';

// Source: fetchmail_server.py:18-64.

describe('computeServerTypeInfo (fetchmail_server.py:18-24)', () => {
  test('Outlook gets its own text, others the base text', () => {
    expect(computeServerTypeInfo('outlook', 'base')).toBe(OUTLOOK_SERVER_TYPE_INFO);
    expect(computeServerTypeInfo('imap', 'base')).toBe('base');
  });

  test('the Outlook text is the exact Odoo string', () => {
    expect(OUTLOOK_SERVER_TYPE_INFO).toBe(
      'Connect your personal Outlook account using OAuth. \nYou will be redirected to the Outlook login page to accept the permissions.',
    );
  });
});

describe('validateOutlookFetchmailServer (fetchmail_server.py:25-30)', () => {
  test('an Outlook incoming server requires SSL', () => {
    expect(
      validateOutlookFetchmailServer({ name: 'Incoming', serverType: 'outlook', isSsl: false }),
    ).toEqual({
      valid: false,
      message: 'SSL is required for server “Incoming”.',
    });
  });

  test('SSL and other server types are valid', () => {
    expect(
      validateOutlookFetchmailServer({ name: 'Incoming', serverType: 'outlook', isSsl: true }),
    ).toEqual({ valid: true });
    expect(
      validateOutlookFetchmailServer({ name: 'Incoming', serverType: 'pop', isSsl: false }),
    ).toEqual({ valid: true });
  });
});

describe('computeServerTypeOnchange (fetchmail_server.py:31-43)', () => {
  test('Outlook forces IMAP over SSL on 993', () => {
    expect(computeServerTypeOnchange('outlook')).toEqual({
      kind: 'outlook',
      server: 'imap.outlook.com',
      isSsl: true,
      port: 993,
    });
  });

  test('another type clears the Outlook tokens', () => {
    expect(computeServerTypeOnchange('pop')).toEqual({
      kind: 'reset-tokens',
      microsoftOutlookRefreshToken: false,
      microsoftOutlookAccessToken: false,
      microsoftOutlookAccessTokenExpiration: false,
    });
  });
});

describe('getOutlookConnectionType (fetchmail_server.py:58-64)', () => {
  test('Outlook always uses IMAP, others defer to the base', () => {
    expect(getOutlookConnectionType('outlook')).toBe('imap');
    expect(getOutlookConnectionType('pop')).toBeNull();
  });
});

describe('usesOutlookImapLogin (fetchmail_server.py:45-56)', () => {
  test('only Outlook uses XOAUTH2', () => {
    expect(usesOutlookImapLogin('outlook')).toBe(true);
    expect(usesOutlookImapLogin('imap')).toBe(false);
  });
});
