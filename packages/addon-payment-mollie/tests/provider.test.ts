import { describe, expect, test } from 'bun:test';

import {
  buildRequestHeaders,
  buildRequestUrl,
  buildRedirectUrl,
  buildWebhookUrl,
  filterSupportedCurrencies,
  getDefaultPaymentMethodCodes,
  parseResponseError,
  supportsTokenization,
} from '@odoo/addon-payment-mollie';

// Ported from payment_mollie/models/payment_provider.py (@ 67611077d3ee).
describe('payment.provider overrides', () => {
  test('_compute_feature_support_fields enables tokenization for mollie only', () => {
    expect(supportsTokenization('mollie')).toBe(true);
    expect(supportsTokenization('stripe')).toBe(false);
  });

  test('_get_supported_currencies filters Mollie currencies in order', () => {
    const names = ['EUR', 'USD', 'BTC', 'JPY'];
    expect(filterSupportedCurrencies('mollie', names)).toEqual(['EUR', 'USD', 'JPY']);
    expect(filterSupportedCurrencies('stripe', names)).toBe(names);
  });

  test('_get_default_payment_method_codes returns card for mollie', () => {
    expect([...getDefaultPaymentMethodCodes('mollie', ['x'])]).toEqual(['card']);
    expect(getDefaultPaymentMethodCodes('stripe', ['x'])).toEqual(['x']);
  });

  test('_build_request_url joins endpoints on the API root', () => {
    expect(buildRequestUrl('/payments')).toBe('https://api.mollie.com/v2/payments');
    expect(buildRequestUrl('payments/')).toBe('https://api.mollie.com/v2/payments');
    expect(buildRequestUrl('/payments/tr_ABC/')).toBe('https://api.mollie.com/v2/payments/tr_ABC');
    expect(buildRequestUrl('/')).toBe('https://api.mollie.com/v2/');
  });

  test('_build_request_headers carries the key and user agent', () => {
    expect(
      buildRequestHeaders({
        apiKey: 'test_key',
        moduleVersion: '20.0.1.0.0',
        odooVersion: '20.0',
      }),
    ).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer test_key',
      'Content-Type': 'application/json',
      'User-Agent': 'Odoo/20.0 MollieNativeOdoo/20.0.1.0.0',
    });
  });

  test('_parse_response_error returns the detail or an empty message', () => {
    expect(parseResponseError({ detail: 'Invalid API key' })).toBe('Invalid API key');
    expect(parseResponseError({})).toBe('');
    expect(parseResponseError({ detail: null })).toBeNull();
  });

  test('the redirect and webhook URLs follow the base path', () => {
    expect(buildRedirectUrl('http://localhost:8069')).toBe(
      'http://localhost:8069/payment/mollie/return',
    );
    expect(buildRedirectUrl('https://shop.example.com/odoo')).toBe(
      'https://shop.example.com/odoo/payment/mollie/return',
    );
    expect(buildWebhookUrl('https://shop.example.com')).toBe(
      'https://shop.example.com/payment/mollie/webhook',
    );
  });
});
