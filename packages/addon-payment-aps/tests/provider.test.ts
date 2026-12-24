import { describe, expect, test } from 'bun:test';

import {
  API_URL_LIVE,
  API_URL_TEST,
  DEFAULT_PAYMENT_METHOD_CODES,
  PROVIDER_SELECTION,
  RETURN_URL_PATH,
  WEBHOOK_URL_PATH,
  apiUrl,
  defaultPaymentMethodCodes,
} from '@odoo/addon-payment-aps';

describe('_aps_get_api_url (payment_provider.py:56-61)', () => {
  test('a live provider uses the production endpoint', () => {
    expect(apiUrl(true)).toBe('https://checkout.payfort.com/FortAPI/paymentPage');
    expect(apiUrl(true)).toBe(API_URL_LIVE);
  });

  test('a test provider uses the sandbox endpoint', () => {
    expect(apiUrl(false)).toBe('https://sbcheckout.payfort.com/FortAPI/paymentPage');
    expect(apiUrl(false)).toBe(API_URL_TEST);
  });
});

describe('_get_default_payment_method_codes (payment_provider.py:47-52)', () => {
  test('aps returns the six primary methods', () => {
    const codes = defaultPaymentMethodCodes('aps');
    expect(codes).toBe(DEFAULT_PAYMENT_METHOD_CODES);
    expect([...(codes ?? [])].sort()).toEqual([
      'benefit',
      'knet',
      'mada',
      'meeza',
      'naps',
      'omannet',
    ]);
  });

  test('another provider returns null so the caller keeps super()', () => {
    expect(defaultPaymentMethodCodes('stripe')).toBeNull();
  });
});

describe('provider and controller constants', () => {
  test('the code selection entry', () => {
    expect(PROVIDER_SELECTION).toEqual({ aps: 'Amazon Payment Services' });
  });

  test('the two routes', () => {
    expect(RETURN_URL_PATH).toBe('/payment/aps/return');
    expect(WEBHOOK_URL_PATH).toBe('/payment/aps/webhook');
  });
});
