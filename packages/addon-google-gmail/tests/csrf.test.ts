import { describe, expect, test } from 'bun:test';

import { buildGmailCsrfMessage, computeGmailCsrfToken } from '../index';

// Source: google_gmail_mixin.py:265-276 and odoo/tools/misc.py:1797-1824.
// Expected HMAC hex and message computed with CPython at the pinned checkout.

describe('buildGmailCsrfMessage', () => {
  test('is repr((scope, (model, id)))', () => {
    expect(buildGmailCsrfMessage('ir.mail_server', 42)).toBe(
      "('google_gmail_oauth', ('ir.mail_server', 42))",
    );
  });
});

describe('computeGmailCsrfToken', () => {
  test('is the HMAC-SHA256 hex digest keyed by the database secret', () => {
    expect(computeGmailCsrfToken('secret', 'ir.mail_server', 42)).toBe(
      '81a20ab8bb92df63a00b5049ba67e357fa2f6581c2e88cc34313f4efa2eeaeb5',
    );
  });

  test('accepts bytes and rejects an empty secret', () => {
    expect(computeGmailCsrfToken(new TextEncoder().encode('secret'), 'ir.mail_server', 42)).toBe(
      '81a20ab8bb92df63a00b5049ba67e357fa2f6581c2e88cc34313f4efa2eeaeb5',
    );
    expect(() => computeGmailCsrfToken('', 'ir.mail_server', 42)).toThrow(
      'Non-empty secret required',
    );
  });
});
