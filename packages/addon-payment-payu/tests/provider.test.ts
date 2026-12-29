import { describe, expect, test } from 'bun:test';

import {
  buildPayuRequestHeaders,
  buildPayuRequestUrl,
  filterPayuSupportedCurrencies,
  missingPayuCredentials,
  parsePayuErrorResponse,
  payuDefaultPaymentMethodCodes,
  payuResetValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_payu/models/payment_provider.py
// (pinned 67611077d3ee). payment_payu ships no test for these helpers; the
// cases derive from the source.

describe('filterPayuSupportedCurrencies (_get_supported_currencies, :42-49)', () => {
  test('keeps only INR, preserving order', () => {
    expect(filterPayuSupportedCurrencies(['EUR', 'INR', 'USD'])).toEqual(['INR']);
    expect(filterPayuSupportedCurrencies(['INR', 'INR'])).toEqual(['INR', 'INR']);
  });

  test('an empty or unsupported list is empty', () => {
    expect(filterPayuSupportedCurrencies([])).toEqual([]);
    expect(filterPayuSupportedCurrencies(['EUR', 'USD'])).toEqual([]);
  });
});

describe('payuDefaultPaymentMethodCodes (_get_default_payment_method_codes, :53-58)', () => {
  test('is the card/netbanking/upi set', () => {
    expect(payuDefaultPaymentMethodCodes()).toEqual(new Set(['card', 'netbanking', 'upi']));
  });

  test('returns a fresh set the caller can mutate', () => {
    const first = payuDefaultPaymentMethodCodes() as Set<string>;
    first.add('emi_india');
    expect(payuDefaultPaymentMethodCodes()).toEqual(new Set(['card', 'netbanking', 'upi']));
  });
});

describe('missingPayuCredentials (_check_payu_credentials_are_set_if_live, :26-38)', () => {
  test('a non-live provider never needs credentials', () => {
    expect(missingPayuCredentials({ isLive: false, keyId: null, merchantSalt: null })).toEqual([]);
  });

  test('a live provider reports each missing credential', () => {
    expect(missingPayuCredentials({ isLive: true, keyId: null, merchantSalt: null })).toEqual([
      'payu_key_id',
      'payu_merchant_salt',
    ]);
    expect(missingPayuCredentials({ isLive: true, keyId: 'key', merchantSalt: null })).toEqual([
      'payu_merchant_salt',
    ]);
    expect(missingPayuCredentials({ isLive: true, keyId: '', merchantSalt: 'salt' })).toEqual([
      'payu_key_id',
    ]);
  });

  test('a live provider with both credentials is valid', () => {
    expect(missingPayuCredentials({ isLive: true, keyId: 'key', merchantSalt: 'salt' })).toEqual(
      [],
    );
  });
});

describe('payuResetValues (_get_reset_values, :93-98)', () => {
  test('clears both credentials', () => {
    expect(payuResetValues()).toEqual({ payu_key_id: null, payu_merchant_salt: null });
  });
});

describe('buildPayuRequestUrl (_build_request_url, :120-142)', () => {
  test('uses the test API by default and the live API when live', () => {
    expect(buildPayuRequestUrl('_payment')).toBe('https://test.payu.in/_payment');
    expect(buildPayuRequestUrl('_payment', { isLive: true })).toBe(
      'https://secure.payu.in/_payment',
    );
  });

  test('proxy requests go to the OAuth proxy base', () => {
    expect(buildPayuRequestUrl('/get_access_token', { isProxyRequest: true })).toBe(
      'https://payu.api.odoo.com/api/payu/1/get_access_token',
    );
  });

  test('token requests go to the partner API', () => {
    expect(
      buildPayuRequestUrl('/api/v1/merchants/merchant/credential', {
        payuAccessToken: 'token',
      }),
    ).toBe('https://partner.payu.in/api/v1/merchants/merchant/credential');
  });

  test('proxy wins over token, token wins over live', () => {
    expect(
      buildPayuRequestUrl('/x', { isProxyRequest: true, payuAccessToken: 'token', isLive: true }),
    ).toBe('https://payu.api.odoo.com/api/payu/1/x');
    expect(buildPayuRequestUrl('/x', { payuAccessToken: 'token', isLive: true })).toBe(
      'https://partner.payu.in/x',
    );
  });

  test('refuses dot segments in the joined URL', () => {
    expect(() => buildPayuRequestUrl('../evil')).toThrow('Dot segments are not allowed');
  });
});

describe('buildPayuRequestHeaders (_build_request_headers, :144-150)', () => {
  test('is a bearer authorization header', () => {
    expect(buildPayuRequestHeaders('abc123')).toEqual({ Authorization: 'Bearer abc123' });
    expect(buildPayuRequestHeaders('')).toEqual({ Authorization: 'Bearer ' });
  });
});

describe('parsePayuErrorResponse (_parse_response_error, :152-156)', () => {
  test('returns the JSON error_description', () => {
    expect(parsePayuErrorResponse({ error_description: 'Invalid key' })).toBe('Invalid key');
    expect(parsePayuErrorResponse({ error: 'invalid_key', error_description: 'Invalid key' })).toBe(
      'Invalid key',
    );
  });

  test('returns null when the response has no description', () => {
    expect(parsePayuErrorResponse({})).toBeNull();
    expect(parsePayuErrorResponse({ error_description: null })).toBeNull();
  });
});
