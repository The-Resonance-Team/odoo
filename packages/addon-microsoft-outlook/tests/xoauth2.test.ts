import { describe, expect, test } from 'bun:test';

import {
  buildImapXoauth2Authenticator,
  buildSmtpXoauth2Command,
  encodeXoauth2Param,
} from '../index';

// Source: ir_mail_server.py:75-83 and fetchmail_server.py:45-56.
// Expected base64 produced with the same SASL shape as Odoo.

const SEP = '\u0001';
const OAUTH2_STRING = `user=test@example.com${SEP}auth=Bearer test_access_token${SEP}${SEP}`;

describe('encodeXoauth2Param', () => {
  test('is base64 of the UTF-8 SASL argument', () => {
    expect(encodeXoauth2Param(OAUTH2_STRING)).toBe(
      'dXNlcj10ZXN0QGV4YW1wbGUuY29tAWF1dGg9QmVhcmVyIHRlc3RfYWNjZXNzX3Rva2VuAQE=',
    );
  });
});

describe('buildSmtpXoauth2Command', () => {
  test('is the AUTH XOAUTH2 command', () => {
    expect(buildSmtpXoauth2Command(OAUTH2_STRING)).toEqual({
      command: 'AUTH',
      args: 'XOAUTH2 dXNlcj10ZXN0QGV4YW1wbGUuY29tAWF1dGg9QmVhcmVyIHRlc3RfYWNjZXNzX3Rva2VuAQE=',
    });
  });
});

describe('buildImapXoauth2Authenticator', () => {
  test('answers every challenge with the SASL argument', () => {
    const authenticator = buildImapXoauth2Authenticator(OAUTH2_STRING);
    expect(authenticator.mechanism).toBe('XOAUTH2');
    expect(authenticator.response()).toBe(OAUTH2_STRING);
    expect(authenticator.response('challenge')).toBe(OAUTH2_STRING);
  });
});
