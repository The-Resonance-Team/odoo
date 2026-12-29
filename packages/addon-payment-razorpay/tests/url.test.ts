import { describe, expect, test } from 'bun:test';

import { urlEncode, urlJoin } from '@odoo/addon-payment-razorpay';

// odoo/tools/urls.py:20-89 and urllib.parse.urlencode.
describe('urlJoin', () => {
  test('joins a base with an absolute path', () => {
    expect(urlJoin('https://example.com', '/payment/razorpay/webhook')).toBe(
      'https://example.com/payment/razorpay/webhook',
    );
    expect(urlJoin('https://example.com/', '/x')).toBe('https://example.com/x');
  });

  test('matches the Odoo docstring examples', () => {
    expect(urlJoin('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
    expect(urlJoin('https://api.example.com/data/', '/?lang=fr')).toBe(
      'https://api.example.com/data/?lang=fr',
    );
  });

  test('the base query is dropped when the extra has none', () => {
    expect(urlJoin('https://example.com/base?x=1', '/path')).toBe('https://example.com/base/path');
  });

  test('an absolute extra must match the base origin and path', () => {
    expect(urlJoin('https://example.com/foo', 'https://example.com/foo/bar')).toBe(
      'https://example.com/foo/bar',
    );
    expect(() => urlJoin('https://example.com/foo', 'https://other.com/foo/bar')).toThrow(
      'Extra URL must use same scheme and host as base',
    );
    expect(() => urlJoin('https://example.com/foo', 'https://example.com/bar')).toThrow();
  });

  test('dot segments are refused', () => {
    expect(() => urlJoin('https://example.com/foo', '/../bar')).toThrow(
      'Dot segments are not allowed',
    );
    expect(() => urlJoin('https://example.com/foo', '/a/./b')).toThrow();
  });

  test('repeated slashes are normalized', () => {
    expect(urlJoin('https://example.com/foo/', '/bar//baz')).toBe(
      'https://example.com/foo/bar/baz',
    );
  });
});

describe('urlEncode', () => {
  test('quote_plus quoting in insertion order', () => {
    expect(
      urlEncode({
        return_url: 'https://example.com/payment/razorpay/oauth/return',
        provider_id: 42,
        csrf_token: 'a b',
      }),
    ).toBe(
      'return_url=https%3A%2F%2Fexample.com%2Fpayment%2Frazorpay%2Foauth%2Freturn' +
        '&provider_id=42&csrf_token=a+b',
    );
  });

  test("escapes !'()* but keeps ~ and unreserved characters", () => {
    expect(urlEncode({ v: "!'()*~-._" })).toBe('v=%21%27%28%29%2A~-._');
  });
});
