import { describe, expect, test } from 'bun:test';

import { extractUrlParams, joinUrl, urlencode } from '@odoo/addon-payment-paypal';

describe('url helpers', () => {
  test('joinUrl keeps the base scheme and host', () => {
    expect(joinUrl('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
    expect(joinUrl('https://api.example.com/data/', '/?lang=fr')).toBe(
      'https://api.example.com/data/?lang=fr',
    );
    expect(joinUrl('https://example.com', '/payment/paypal/webhook/')).toBe(
      'https://example.com/payment/paypal/webhook/',
    );
  });

  test('joinUrl refuses dot segments and foreign hosts', () => {
    expect(() => joinUrl('https://example.com/foo', '../bar')).toThrow('Dot segments');
    expect(() => joinUrl('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
    expect(joinUrl('https://example.com/v1/', 'https://example.com/v1/x')).toBe(
      'https://example.com/v1/x',
    );
  });

  test('urlencode keeps insertion order and uses + for spaces', () => {
    expect(urlencode({ reference: 'SO/1', access_token: 'a b' })).toBe(
      'reference=SO%2F1&access_token=a+b',
    );
  });

  test('extractUrlParams decodes, drops blanks and keeps the last duplicate', () => {
    expect(
      extractUrlParams('https://x.test/pay?token=abc&foo=bar%20baz&empty=&flag&a=1&a=2'),
    ).toEqual({ token: 'abc', foo: 'bar baz', a: '2' });
    expect(extractUrlParams('https://x.test/pay')).toEqual({});
  });
});
