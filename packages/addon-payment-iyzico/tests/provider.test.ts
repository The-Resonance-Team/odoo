import { describe, expect, test } from 'bun:test';

import {
  defaultPaymentMethodCodes,
  filterSupportedCurrencies,
  parseResponseContent,
  parseResponseError,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_iyzico/models/payment_provider.py
// :26-40 (currencies), :44-50 (default methods), :92-107 (response parsing).

describe('filterSupportedCurrencies (_get_supported_currencies)', () => {
  test('iyzico keeps only supported currencies and their order', () => {
    expect(filterSupportedCurrencies('iyzico', ['USD', 'XXX', 'TRY', 'EUR', 'USD'])).toEqual([
      'USD',
      'TRY',
      'EUR',
      'USD',
    ]);
  });

  test('another provider keeps every currency', () => {
    expect(filterSupportedCurrencies('stripe', ['USD', 'XXX', 'TRY'])).toEqual([
      'USD',
      'XXX',
      'TRY',
    ]);
  });

  test('the supported list is an input', () => {
    expect(filterSupportedCurrencies('iyzico', ['AAA', 'BBB'], ['BBB'])).toEqual(['BBB']);
  });

  test('an empty currency list stays empty', () => {
    expect(filterSupportedCurrencies('iyzico', [])).toEqual([]);
  });
});

describe('defaultPaymentMethodCodes (_get_default_payment_method_codes)', () => {
  test('iyzico activates card', () => {
    expect(defaultPaymentMethodCodes('iyzico', ['bank_transfer'])).toEqual(['card']);
  });

  test('another provider keeps the fallback codes', () => {
    expect(defaultPaymentMethodCodes('adyen', ['card', 'bank_transfer'])).toEqual([
      'card',
      'bank_transfer',
    ]);
  });
});

describe('parseResponseError (_parse_response_error)', () => {
  test('returns the provider error message', () => {
    expect(parseResponseError({ errorMessage: 'boom' })).toBe('boom');
  });

  test('a missing or null message is null', () => {
    expect(parseResponseError({})).toBeNull();
    expect(parseResponseError({ errorMessage: null })).toBeNull();
  });

  test('a non-string message is stringified', () => {
    expect(parseResponseError({ errorMessage: 42 })).toBe('42');
  });
});

describe('parseResponseContent (_parse_response_content)', () => {
  test('a success status returns the content', () => {
    const content = { status: 'success', paymentId: '24232079' };
    expect(parseResponseContent(content)).toEqual({ ok: true, content });
  });

  test('any other status is a rejection carrying the error message', () => {
    expect(parseResponseContent({ status: 'failure', errorMessage: 'bad' })).toEqual({
      ok: false,
      errorMessage: 'bad',
    });
    expect(parseResponseContent({ status: 'failure' })).toEqual({
      ok: false,
      errorMessage: null,
    });
  });
});
