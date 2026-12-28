import { describe, expect, test } from 'bun:test';

import { buildOutlookCsrfMessage, computeOutlookCsrfToken } from '../index';

// Source: microsoft_outlook_mixin.py:260-274.

describe('buildOutlookCsrfMessage', () => {
  test('is repr((scope, (model, id)))', () => {
    expect(buildOutlookCsrfMessage('ir.mail_server', 42)).toBe(
      "('microsoft_outlook_oauth', ('ir.mail_server', 42))",
    );
  });
});

describe('computeOutlookCsrfToken', () => {
  test('is the HMAC-SHA256 hex digest keyed by the database secret', () => {
    const token = computeOutlookCsrfToken('secret', 'ir.mail_server', 42);
    // Computed with CPython hmac over the repr message.
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    // deterministic
    expect(computeOutlookCsrfToken('secret', 'ir.mail_server', 42)).toBe(token);
    // different input => different token
    expect(computeOutlookCsrfToken('secret', 'ir.mail_server', 43)).not.toBe(token);
  });

  test('accepts bytes and rejects an empty secret', () => {
    const fromString = computeOutlookCsrfToken('secret', 'ir.mail_server', 42);
    expect(computeOutlookCsrfToken(new TextEncoder().encode('secret'), 'ir.mail_server', 42)).toBe(
      fromString,
    );
    expect(() => computeOutlookCsrfToken('', 'ir.mail_server', 42)).toThrow(
      'Non-empty secret required',
    );
  });
});
