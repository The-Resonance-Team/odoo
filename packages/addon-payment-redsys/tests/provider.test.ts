import { describe, expect, test } from 'bun:test';

import {
  FEATURE_SUPPORT,
  LIVE_BASE_URL,
  PROVIDER_FIELDS,
  PROVIDER_SELECTION_ADD,
  TEST_BASE_URL,
  buildRequestUrl,
  defaultPaymentMethodCodes,
  parseRedsysResponse,
} from '@odoo/addon-payment-redsys';

import { ENCODED_MERCHANT_PARAMETERS, MERCHANT_PARAMETERS } from './fixtures';

// Source: addons/payment_redsys/models/payment_provider.py:27-100.
describe('payment.provider extensions', () => {
  test('the selection adds Redsys (payment_provider.py:27-29)', () => {
    expect(PROVIDER_SELECTION_ADD).toEqual({ redsys: 'Redsys' });
  });

  test('the three credential fields are declared (payment_provider.py:30-41)', () => {
    expect(PROVIDER_FIELDS.map((field) => field.name)).toEqual([
      'redsys_merchant_code',
      'redsys_merchant_terminal',
      'redsys_secret_key',
    ]);
    expect(PROVIDER_FIELDS.every((field) => field.requiredIfProvider === 'redsys')).toBe(true);
    expect(PROVIDER_FIELDS.every((field) => !field.copy)).toBe(true);
    expect(PROVIDER_FIELDS[2].groups).toBe('base.group_system');
  });

  test('tokenization is supported (payment_provider.py:45-48)', () => {
    expect(FEATURE_SUPPORT).toEqual({ supportTokenization: true });
  });

  test('the default methods apply to Redsys only (payment_provider.py:52-57)', () => {
    expect([...(defaultPaymentMethodCodes('redsys') ?? [])].sort()).toEqual(['bizum', 'card']);
    expect(defaultPaymentMethodCodes('stripe')).toBeNull();
  });

  test('the request URL uses the live or test base (payment_provider.py:61-70)', () => {
    expect(buildRequestUrl('/realizarPago', true)).toBe(`${LIVE_BASE_URL}/realizarPago`);
    expect(buildRequestUrl('/realizarPago', false)).toBe(`${TEST_BASE_URL}/realizarPago`);
    expect(LIVE_BASE_URL).toBe('https://sis.redsys.es/sis');
    expect(TEST_BASE_URL).toBe('https://sis-t.redsys.es:25443/sis');
  });

  test('the response content decodes Ds_MerchantParameters (payment_provider.py:94-100)', () => {
    expect(parseRedsysResponse({ Ds_MerchantParameters: ENCODED_MERCHANT_PARAMETERS })).toEqual(
      MERCHANT_PARAMETERS,
    );
    expect(() => parseRedsysResponse({})).toThrow(TypeError);
  });
});
