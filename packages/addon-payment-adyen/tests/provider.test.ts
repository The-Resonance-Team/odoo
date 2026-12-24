import { describe, expect, test } from 'bun:test';

import {
  ADYEN_FEATURE_SUPPORT,
  buildRequestHeaders,
  buildRequestUrl,
  computeShopperReference,
  extractApiUrlPrefix,
  getDefaultPaymentMethodCodes,
  getInlineFormValues,
  hasAdyenTransaction,
  normalizeProviderValues,
  parseResponseError,
  partnerCountryCode,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_adyen/models/payment_provider.py:53-181
// and wizards/payment_capture_wizard.py:11-15.

const EUR = { name: 'EUR', decimalPlaces: 2 };

describe('API URL prefix', () => {
  test('keeps only the word-word host prefix', () => {
    expect(extractApiUrlPrefix('https://foo-bar.example.com')).toBe('foo-bar');
    // \w includes digits, so the greedy group keeps them.
    expect(extractApiUrlPrefix('abc-def123')).toBe('abc-def123');
  });

  test('leaves a value without a word-word prefix unchanged', () => {
    // tests/common.py sets the prefix to 'prefix'.
    expect(extractApiUrlPrefix('prefix')).toBe('prefix');
  });

  test('normalizes create/write values without mutating them', () => {
    const values = { adyen_api_url_prefix: 'https://foo-bar.example.com', other: 1 };
    const normalized = normalizeProviderValues(values);
    expect(normalized).toEqual({ adyen_api_url_prefix: 'foo-bar', other: 1 });
    expect(values.adyen_api_url_prefix).toBe('https://foo-bar.example.com');
  });

  test('leaves falsy prefixes alone', () => {
    expect(normalizeProviderValues({ adyen_api_url_prefix: null })).toEqual({
      adyen_api_url_prefix: null,
    });
  });
});

describe('provider decisions', () => {
  test('Adyen defaults to card, other providers defer to payment', () => {
    const defaultCodes = getDefaultPaymentMethodCodes('adyen');
    expect(defaultCodes).not.toBeNull();
    expect([...(defaultCodes ?? [])]).toEqual(['card']);
    expect(getDefaultPaymentMethodCodes('stripe')).toBeNull();
  });

  test('feature support is partial capture/refund with tokenization', () => {
    expect(ADYEN_FEATURE_SUPPORT).toEqual({
      supportManualCapture: 'partial',
      supportRefund: 'partial',
      supportTokenization: true,
    });
  });

  test('inline form values map the payment method code', () => {
    expect(
      getInlineFormValues({
        clientKey: 'client-key',
        paymentMethodCode: 'mastercard',
        amount: 1111.11,
        currency: EUR,
      }),
    ).toEqual({
      client_key: 'client-key',
      adyen_pm_code: 'mc',
      formatted_amount: { value: 111111, currency: 'EUR' },
    });
    expect(getInlineFormValues({ clientKey: 'ck', paymentMethodCode: 'card' }).adyen_pm_code).toBe(
      'card',
    );
  });

  test('shopper references are partner ids', () => {
    expect(computeShopperReference(42)).toBe('ODOO_PARTNER_42');
    expect(computeShopperReference(7n)).toBe('ODOO_PARTNER_7');
  });

  test('country code falls back to the company then NL', () => {
    expect(partnerCountryCode('BE', 'FR')).toBe('BE');
    expect(partnerCountryCode(null, 'FR')).toBe('FR');
    expect(partnerCountryCode(null, null)).toBe('NL');
    expect(partnerCountryCode('', '')).toBe('NL');
  });

  test('the capture wizard detects an Adyen transaction', () => {
    expect(hasAdyenTransaction(['stripe', 'adyen'])).toBe(true);
    expect(hasAdyenTransaction(['stripe'])).toBe(false);
    expect(hasAdyenTransaction([])).toBe(false);
  });
});

describe('request URL', () => {
  test('test mode uses checkout-test with the endpoint version', () => {
    expect(buildRequestUrl({ endpoint: '/payments', isLive: false })).toBe(
      'https://checkout-test.adyen.com/checkout/V71/payments',
    );
    expect(buildRequestUrl({ endpoint: '/disable', isLive: false })).toBe(
      'https://checkout-test.adyen.com/checkout/V68/disable',
    );
  });

  test('live mode uses the provider prefix', () => {
    expect(buildRequestUrl({ endpoint: '/payments', isLive: true, apiUrlPrefix: 'foo-bar' })).toBe(
      'https://foo-bar-checkout-live.adyenpayments.com/checkout/V71/payments',
    );
  });

  test('endpoint params fill the placeholder', () => {
    expect(
      buildRequestUrl({
        endpoint: '/payments/{}/captures',
        endpointParam: 'PSP123',
        isLive: false,
      }),
    ).toBe('https://checkout-test.adyen.com/checkout/V71/payments/PSP123/captures');
    expect(
      buildRequestUrl({ endpoint: '/payments', endpointParam: 'ignored', isLive: false }),
    ).toBe('https://checkout-test.adyen.com/checkout/V71/payments');
  });
});

describe('request headers', () => {
  test('POST requests add the idempotency key', () => {
    expect(buildRequestHeaders({ method: 'POST', apiKey: 'key', idempotencyKey: 'idem' })).toEqual({
      'X-API-Key': 'key',
      'idempotency-key': 'idem',
    });
  });

  test('no idempotency key means no header', () => {
    expect(buildRequestHeaders({ method: 'POST', apiKey: 'key' })).toEqual({ 'X-API-Key': 'key' });
    expect(buildRequestHeaders({ method: 'GET', apiKey: 'key', idempotencyKey: 'idem' })).toEqual({
      'X-API-Key': 'key',
    });
  });
});

describe('response error', () => {
  test('reads the message from the decoded body', () => {
    expect(parseResponseError({ message: 'Invalid API key' })).toBe('Invalid API key');
    expect(parseResponseError({})).toBe('');
    expect(parseResponseError({ message: null })).toBe('');
  });
});
