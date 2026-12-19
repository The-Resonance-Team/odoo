import { describe, expect, test } from 'bun:test';

import {
  buildStripeRequestHeaders,
  buildStripeRequestUrl,
  encodeUrlParams,
  joinUrl,
  parseStripeResponseError,
  STRIPE_API_URL,
  PROXY_URL,
} from '../index';

// Odoo 20 source: addons/payment_stripe/models/payment_provider.py:496-529.

describe('joinUrl (urljoin uses)', () => {
  test('an absolute path replaces the base path', () => {
    expect(joinUrl('http://localhost:8069', '/payment/stripe/return')).toBe(
      'http://localhost:8069/payment/stripe/return',
    );
  });

  test('a relative path is appended', () => {
    expect(joinUrl(PROXY_URL, '2/accounts')).toBe(
      'https://stripe.api.odoo.com/api/stripe/2/accounts',
    );
  });

  test('an absolute URL is returned unchanged', () => {
    expect(joinUrl('http://localhost:8069', 'https://example.com/x')).toBe('https://example.com/x');
  });
});

describe('encodeUrlParams (Werkzeug url_encode)', () => {
  test('encodes reserved characters and spaces', () => {
    expect(encodeUrlParams({ reference: 'TX/2026/0001' })).toBe('reference=TX%2F2026%2F0001');
    expect(encodeUrlParams({ reference: 'a b' })).toBe('reference=a+b');
    expect(encodeUrlParams({ a: 1, b: 'x' })).toBe('a=1&b=x');
  });
});

describe('buildStripeRequestUrl (payment_provider.py:496-500)', () => {
  test('uses the Stripe API origin by default', () => {
    expect(buildStripeRequestUrl('payment_intents')).toBe(
      'https://api.stripe.com/v1/payment_intents',
    );
    expect(STRIPE_API_URL).toBe('https://api.stripe.com/v1/');
  });

  test('uses the proxy URL for proxy requests', () => {
    expect(buildStripeRequestUrl('2/accounts', { isProxyRequest: true })).toBe(
      'https://stripe.api.odoo.com/api/stripe/2/accounts',
    );
  });
});

describe('buildStripeRequestHeaders (payment_provider.py:503-524)', () => {
  test('a normal request carries the bearer key and the pinned version', () => {
    expect(buildStripeRequestHeaders({ method: 'GET', secretKey: 'sk_test_123' })).toEqual({
      AUTHORIZATION: 'Bearer sk_test_123',
      'Stripe-Version': '2019-05-16',
    });
  });

  test('extra headers are merged', () => {
    const headers = buildStripeRequestHeaders({
      method: 'GET',
      secretKey: 'sk',
      extraHeaders: { 'Stripe-Account': 'acct_1' },
    });
    expect(headers['Stripe-Account']).toBe('acct_1');
  });

  test('a POST with an idempotency key adds it, other methods do not', () => {
    expect(
      buildStripeRequestHeaders({ method: 'POST', secretKey: 'sk', idempotencyKey: 'key' })[
        'Idempotency-Key'
      ],
    ).toBe('key');
    expect(
      buildStripeRequestHeaders({ method: 'GET', secretKey: 'sk', idempotencyKey: 'key' })[
        'Idempotency-Key'
      ],
    ).toBeUndefined();
  });

  test('proxy requests carry no headers', () => {
    expect(
      buildStripeRequestHeaders({
        method: 'POST',
        secretKey: 'sk',
        isProxyRequest: true,
        idempotencyKey: 'key',
      }),
    ).toEqual({});
  });
});

describe('parseStripeResponseError (payment_provider.py:527-529)', () => {
  test('reads the nested error message', () => {
    expect(parseStripeResponseError({ error: { message: 'Card declined' } })).toBe('Card declined');
  });

  test('missing or malformed errors are empty', () => {
    expect(parseStripeResponseError({})).toBe('');
    expect(parseStripeResponseError({ error: {} })).toBe('');
    expect(parseStripeResponseError({ error: { message: 42 } })).toBe('');
    expect(parseStripeResponseError(null)).toBe('');
    expect(parseStripeResponseError('oops')).toBe('');
  });
});
