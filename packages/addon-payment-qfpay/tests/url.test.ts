import { describe, expect, test } from 'bun:test';

import { joinUrl, urlencode } from '@odoo/addon-payment-qfpay';

describe('urljoin (odoo/tools/urls.py:20-120)', () => {
  test('docstring examples', () => {
    expect(joinUrl('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
    expect(joinUrl('https://api.example.com/data/', '/?lang=fr')).toBe(
      'https://api.example.com/data/?lang=fr',
    );
    expect(() => joinUrl('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
  });

  test('keeps the base host and normalizes slashes', () => {
    expect(joinUrl('http://localhost:8069', '/payment/qfpay/return')).toBe(
      'http://localhost:8069/payment/qfpay/return',
    );
    expect(
      joinUrl('https://openapi-int.qfapi.com', '/payment_element/v1/create_payment_intent'),
    ).toBe('https://openapi-int.qfapi.com/payment_element/v1/create_payment_intent');
  });

  test('an absolute extra URL that matches the base is accepted', () => {
    expect(joinUrl('https://example.com/foo', 'https://example.com/foo/bar')).toBe(
      'https://example.com/foo/bar',
    );
  });

  test('dot segments are rejected', () => {
    expect(() => joinUrl('https://example.com/foo', '../bar')).toThrow(
      'Dot segments are not allowed',
    );
  });
});

describe('urlencode', () => {
  test('spaces become +', () => {
    expect(urlencode({ out_trade_no: 'Test Transaction' })).toBe('out_trade_no=Test+Transaction');
  });

  test("escapes the characters Python's quote_plus escapes", () => {
    expect(urlencode({ a: "!*'()~" })).toBe('a=%21%2A%27%28%29~');
  });
});
