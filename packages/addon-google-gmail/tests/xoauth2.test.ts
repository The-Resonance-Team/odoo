import { describe, expect, test } from 'bun:test';

import {
  buildImapXoauth2Authenticator,
  buildSmtpXoauth2Command,
  encodeXoauth2Param,
} from '../index';

// Source: ir_mail_server.py:71-78 and fetchmail_server.py:41-52. The base64
// values were produced with CPython's base64.b64encode at the pinned checkout.

const SEP = '\u0001';
const OAUTH2_STRING = `user=user-account${SEP}auth=Bearer fake_access_token${SEP}${SEP}`;

describe('encodeXoauth2Param', () => {
  test('is base64 of the UTF-8 SASL argument', () => {
    expect(encodeXoauth2Param(OAUTH2_STRING)).toBe(
      'dXNlcj11c2VyLWFjY291bnQBYXV0aD1CZWFyZXIgZmFrZV9hY2Nlc3NfdG9rZW4BAQ==',
    );
  });
});

describe('buildSmtpXoauth2Command', () => {
  test('is the AUTH XOAUTH2 command', () => {
    expect(buildSmtpXoauth2Command(OAUTH2_STRING)).toEqual({
      command: 'AUTH',
      args: 'XOAUTH2 dXNlcj11c2VyLWFjY291bnQBYXV0aD1CZWFyZXIgZmFrZV9hY2Nlc3NfdG9rZW4BAQ==',
    });
  });
});

describe('buildImapXoauth2Authenticator', () => {
  test('answers every challenge with the SASL argument', () => {
    const authenticator = buildImapXoauth2Authenticator(OAUTH2_STRING);
    expect(authenticator.mechanism).toBe('XOAUTH2');
    expect(authenticator.response()).toBe(OAUTH2_STRING);
    expect(authenticator.response('a challenge')).toBe(OAUTH2_STRING);
  });
});
