import { describe, expect, test } from 'bun:test';

import {
  buildRequestHeaders,
  buildRequestUrl,
  defaultPaymentMethodCodes,
  featureSupportUpdates,
  filterSupportedCurrencies,
  filterValidationProviders,
  parseResponseContent,
  parseResponseError,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_flutterwave/models/payment_provider.py.
describe('filterSupportedCurrencies', () => {
  test('a Flutterwave provider keeps only the supported currencies', () => {
    // test_available_for_unsupported_currencies: AFN is not in SUPPORTED_CURRENCIES.
    const currencies = [{ name: 'USD' }, { name: 'AFN' }, { name: 'NGN' }];
    expect(filterSupportedCurrencies('flutterwave', currencies)).toEqual([
      { name: 'USD' },
      { name: 'NGN' },
    ]);
  });

  test('another provider keeps every currency', () => {
    const currencies = [{ name: 'USD' }, { name: 'AFN' }];
    expect(filterSupportedCurrencies('stripe', currencies)).toEqual(currencies);
  });
});

describe('defaultPaymentMethodCodes', () => {
  test('Flutterwave defaults to card', () => {
    expect(defaultPaymentMethodCodes('flutterwave')).toEqual(new Set(['card']));
  });

  test('another provider falls back to the base default, an empty set', () => {
    expect(defaultPaymentMethodCodes('stripe')).toEqual(new Set());
  });
});

describe('featureSupportUpdates', () => {
  test('Flutterwave enables tokenization', () => {
    expect(featureSupportUpdates('flutterwave')).toEqual({ supportTokenization: true });
  });

  test('another provider gets no update', () => {
    expect(featureSupportUpdates('stripe')).toEqual({});
  });
});

describe('filterValidationProviders', () => {
  const flutterwave = { code: 'flutterwave' };
  const stripe = { code: 'stripe' };

  test('validation transactions drop Flutterwave and report why', () => {
    // test_available_for_validation_transactions
    const result = filterValidationProviders([flutterwave, stripe], true);
    expect(result.providers).toEqual([stripe]);
    expect(result.rejected).toEqual([
      { provider: flutterwave, available: false, reason: 'validation_not_supported' },
    ]);
  });

  test('regular transactions keep every provider', () => {
    const result = filterValidationProviders([flutterwave, stripe], false);
    expect(result.providers).toEqual([flutterwave, stripe]);
    expect(result.rejected).toEqual([]);
  });
});

describe('buildRequestUrl', () => {
  test('an endpoint is appended to the v3 API base', () => {
    expect(buildRequestUrl('payments')).toBe('https://api.flutterwave.com/v3/payments');
    expect(buildRequestUrl('transactions/verify_by_reference')).toBe(
      'https://api.flutterwave.com/v3/transactions/verify_by_reference',
    );
  });

  test('a leading slash does not reset the base path', () => {
    expect(buildRequestUrl('/payments')).toBe('https://api.flutterwave.com/v3/payments');
  });

  test('an absolute URL on the same host within the base path is accepted', () => {
    expect(buildRequestUrl('https://api.flutterwave.com/v3/payments')).toBe(
      'https://api.flutterwave.com/v3/payments',
    );
  });

  test('an absolute URL escaping the base is rejected', () => {
    expect(() => buildRequestUrl('https://example.com/payments')).toThrow();
    expect(() => buildRequestUrl('https://api.flutterwave.com/other')).toThrow();
  });

  test('dot segments are rejected', () => {
    expect(() => buildRequestUrl('../payments')).toThrow('Dot segments are not allowed');
  });
});

describe('buildRequestHeaders', () => {
  test('the secret key is sent as a bearer token', () => {
    expect(buildRequestHeaders('FLWSECK_TEST-123456-X')).toEqual({
      Authorization: 'Bearer FLWSECK_TEST-123456-X',
    });
  });
});

describe('response parsing', () => {
  test('the error message is read from the JSON body', () => {
    expect(parseResponseError({ message: 'Invalid amount' })).toBe('Invalid amount');
    expect(parseResponseError({})).toBe('');
  });

  test('the response content is the data key', () => {
    // test_parse_response_content
    expect(parseResponseContent({ data: 'value' })).toBe('value');
    expect(() => parseResponseContent({})).toThrow("KeyError: 'data'");
  });
});
