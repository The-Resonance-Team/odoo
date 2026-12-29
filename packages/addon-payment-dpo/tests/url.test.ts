import { describe, expect, test } from 'bun:test';

import { joinUrl } from '../index';

// Cases from odoo-old/odoo/tools/urls.py:20-72 (pinned 67611077d3ee), used by
// payment_transaction.py:48 for the DPO return URL.

describe('joinUrl', () => {
  test('joins a relative path under the base path', () => {
    expect(joinUrl('https://example.com', '/payment/dpo/return')).toBe(
      'https://example.com/payment/dpo/return',
    );
    expect(joinUrl('https://example.com/', '/payment/dpo/return')).toBe(
      'https://example.com/payment/dpo/return',
    );
  });

  test('keeps the base query only when the extra has none', () => {
    // The source's docstring example: https://api.example.com/v1/?bar=fiz
    expect(joinUrl('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
    expect(joinUrl('https://example.com/base?x=1', '?y=2')).toBe('https://example.com/base?y=2');
  });

  test('a trailing slash is preserved when the extra path is only a slash', () => {
    // The source's docstring example: https://example.com/data/
    expect(joinUrl('https://example.com/data/', '/?lang=fr')).toBe(
      'https://example.com/data/?lang=fr',
    );
  });

  test('normalizes duplicate slashes', () => {
    expect(joinUrl('https://example.com//foo', '')).toBe('https://example.com/foo');
  });

  test('allows an absolute extra URL that stays within the base', () => {
    expect(joinUrl('https://example.com/foo', 'https://example.com/foo/bar')).toBe(
      'https://example.com/foo/bar',
    );
  });

  test('rejects an absolute extra URL with another host', () => {
    expect(() => joinUrl('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
  });

  test('rejects an absolute extra URL outside the base path', () => {
    expect(() => joinUrl('https://example.com/foo', 'https://example.com/foobar')).toThrow();
    expect(() => joinUrl('https://example.com', '//evil.example/x')).toThrow();
  });

  test('rejects dot segments, including encoded ones', () => {
    expect(() => joinUrl('https://example.com/foo', '/../bar')).toThrow(
      'Dot segments are not allowed',
    );
    expect(() => joinUrl('https://example.com/foo', '/%2e%2e/bar')).toThrow(
      'Dot segments are not allowed',
    );
  });

  test('a backslash-prefixed host cannot escape the base host', () => {
    // urls.py:70 prevents "\\example.com/" resolving as "//example.com/".
    expect(joinUrl('https://example.com', '\\example.com/')).toBe(
      'https://example.com/example.com/',
    );
  });

  test('works without a scheme or host', () => {
    expect(joinUrl('/base', '/sub')).toBe('/base/sub');
  });

  test('rejects non-string arguments at runtime', () => {
    expect(() => joinUrl(1 as unknown as string, '/sub')).toThrow('Base URL must be a string');
    expect(() => joinUrl('/base', 1 as unknown as string)).toThrow('Extra URL must be a string');
  });
});
