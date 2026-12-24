import { describe, expect, test } from 'bun:test';

import {
  buildRequestHeaders,
  buildRequestUrl,
  calculateSignature,
  generateRandomKey,
  RANDOM_KEY_ALPHABET,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_iyzico/models/payment_provider.py
// :57-90. Odoo's own test: tests/test_payment_provider.py
// test_signature_calculation_for_outgoing_data (secret 'iyzipay_secret' from
// tests/common.py). The other expected signatures were computed with Python
// json.dumps + hmac.sha256, the exact Odoo formula.

describe('calculateSignature (_iyzico_calculate_signature)', () => {
  test("matches Odoo's expected signature for outgoing data", () => {
    expect(
      calculateSignature({
        keySecret: 'iyzipay_secret',
        endpoint: '/dummy',
        payload: { dummy: 'dummy' },
        randomString: 'random_string',
      }),
    ).toBe('ad5a61b79b941a805bb95aecac0ae2c9c4889fd92f534830be87c6b8d5d8fc2f');
  });

  test('serializes like Python json.dumps for non-ASCII and control characters', () => {
    expect(
      calculateSignature({
        keySecret: 'secret-key',
        endpoint: '/api/test',
        payload: {
          name: 'café ☺ 😀',
          note: 'tab\t nl\n quote" back\\ ctrl\u0001',
        },
        randomString: 'R4nd0m12',
      }),
    ).toBe('ac07eaba8d88670b8247f614cf7d7da32aeb2c4ce74e5bb4573adc3c377f7b47');
  });

  test('keeps insertion order and Python separators for nested values', () => {
    expect(
      calculateSignature({
        keySecret: 's3cr3t',
        endpoint: 'payment/iyzipos/checkoutform/initialize/auth/ecom',
        payload: { b: 1, a: [1, 2.5, null, true, false], nested: { k: 'v' } },
        randomString: 'abcdefgh',
      }),
    ).toBe('5e5de14da00fd5792426426a693edfcd229a0494bd01dd6f63ffa35c4a8031d4');
  });
});

describe('buildRequestHeaders (_build_request_headers)', () => {
  test('wraps the signature in the IYZWSv2 authorization and echoes the random key', () => {
    expect(
      buildRequestHeaders({
        keyId: 'iyzipay_key',
        keySecret: 'iyzipay_secret',
        endpoint: '/dummy',
        payload: { dummy: 'dummy' },
        randomString: 'random_string',
      }),
    ).toEqual({
      Authorization:
        'IYZWSv2 YXBpS2V5Oml5emlwYXlfa2V5JnJhbmRvbUtleTpyYW5kb21fc3RyaW5nJnNpZ25hdHVyZTphZDVhNjFiNzliOTQxYTgwNWJiOTVhZWNhYzBhZTJjOWM0ODg5ZmQ5MmY1MzQ4MzBiZTg3YzZiOGQ1ZDhmYzJm',
      'x-iyzi-rnd': 'random_string',
    });
  });
});

describe('buildRequestUrl (_build_request_url)', () => {
  test('joins the sandbox and live API hosts with the endpoint', () => {
    expect(buildRequestUrl('payment/iyzipos/checkoutform/initialize/auth/ecom', false)).toBe(
      'https://sandbox-api.iyzipay.com/payment/iyzipos/checkoutform/initialize/auth/ecom',
    );
    expect(buildRequestUrl('/payment/x', true)).toBe('https://api.iyzipay.com/payment/x');
  });

  test('an absolute endpoint on the same host is allowed', () => {
    expect(buildRequestUrl('https://sandbox-api.iyzipay.com/payment/x', false)).toBe(
      'https://sandbox-api.iyzipay.com/payment/x',
    );
  });

  test('a foreign host is rejected like odoo.tools.urls.urljoin', () => {
    expect(() => buildRequestUrl('https://evil.example.com/payment/x', false)).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
  });

  test('dot segments are rejected', () => {
    expect(() => buildRequestUrl('payment/../secret', false)).toThrow(
      'Dot segments are not allowed',
    );
  });

  test('the endpoint query is kept', () => {
    expect(buildRequestUrl('payment/x?a=1&b=2', false)).toBe(
      'https://sandbox-api.iyzipay.com/payment/x?a=1&b=2',
    );
  });
});

describe('generateRandomKey', () => {
  test('the alphabet is string.ascii_letters + string.digits', () => {
    expect(RANDOM_KEY_ALPHABET).toBe(
      'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
    );
    expect(RANDOM_KEY_ALPHABET).toHaveLength(62);
  });

  test('draws characters from the injected random source', () => {
    expect(generateRandomKey(() => 0)).toBe('aaaaaaaa');
    expect(generateRandomKey(() => 0.5, 4)).toBe('FFFF');
    // A source returning 1 is out of its contract; the last index is used.
    expect(generateRandomKey(() => 1, 3)).toBe('999');
  });
});
