import { describe, expect, test } from 'bun:test';

import {
  buildRequestAuth,
  buildRequestHeaders,
  buildRequestUrl,
  computeFeatureSupportFields,
  DEFAULT_PAYMENT_METHOD_CODES,
  getDefaultPaymentMethodCodes,
  getSupportedCurrencies,
  getValidationCurrencyName,
  parseResponseError,
} from '../index';

// Ported expectations of odoo-old/addons/payment_xendit/tests/test_payment_provider.py and the
// payment_provider.py methods it exercises.

describe('payment provider', () => {
  // test_not_available_for_unsupported_currencies
  test('keeps only supported currencies for xendit', () => {
    expect(getSupportedCurrencies('xendit', ['AFN'])).toEqual([]);
    expect(getSupportedCurrencies('xendit', ['IDR', 'AFN', 'PHP'])).toEqual(['IDR', 'PHP']);
    expect(getSupportedCurrencies('other', ['AFN'])).toEqual(['AFN']);
  });

  // test_validation_currency_prefers_company_currency
  test('prefers the company currency for validation when xendit supports it', () => {
    expect(getValidationCurrencyName({ code: 'xendit', companyCurrencyName: 'PHP' })).toBe('PHP');
    expect(getValidationCurrencyName({ code: 'xendit', companyCurrencyName: 'AFN' })).toBeNull();
    expect(getValidationCurrencyName({ code: 'other', companyCurrencyName: 'PHP' })).toBeNull();
  });

  test('enables tokenization for xendit', () => {
    expect(computeFeatureSupportFields({ code: 'xendit', supportTokenization: false })).toEqual({
      supportTokenization: true,
    });
    expect(computeFeatureSupportFields({ code: 'other', supportTokenization: false })).toEqual({
      supportTokenization: false,
    });
  });

  test('exposes the default payment method codes for xendit only', () => {
    expect(getDefaultPaymentMethodCodes('xendit')).toBe(DEFAULT_PAYMENT_METHOD_CODES);
    expect(DEFAULT_PAYMENT_METHOD_CODES.has('card')).toBe(true);
    expect(DEFAULT_PAYMENT_METHOD_CODES.has('fpx')).toBe(true);
    expect(DEFAULT_PAYMENT_METHOD_CODES.has('kredivo')).toBe(false);
    expect(getDefaultPaymentMethodCodes('other')).toBeNull();
  });

  test('builds the api request url', () => {
    expect(buildRequestUrl('sessions')).toBe('https://api.xendit.co/sessions');
    expect(buildRequestUrl('v3/payment_requests/pr-1')).toBe(
      'https://api.xendit.co/v3/payment_requests/pr-1',
    );
  });

  test('sets the api-version header only when given', () => {
    expect(buildRequestHeaders('2024-11-11')).toEqual({ 'api-version': '2024-11-11' });
    expect(buildRequestHeaders()).toEqual({});
    expect(buildRequestHeaders(null)).toEqual({});
  });

  test('uses the secret key as basic-auth username with an empty password', () => {
    expect(buildRequestAuth('xnd_secret_key')).toEqual(['xnd_secret_key', '']);
  });

  test('reads the message of an error response', () => {
    expect(parseResponseError({ error_code: 'API_VALIDATION_ERROR', message: 'Bad amount' })).toBe(
      'Bad amount',
    );
    expect(parseResponseError({ error_code: 'X' })).toBeUndefined();
    expect(parseResponseError('not json')).toBeUndefined();
  });
});
