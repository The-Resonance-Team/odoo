import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  MAX_REFERENCE_LENGTH,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  PROVIDER_CODE,
  PROVIDER_DEFAULTS,
  PROVIDER_FIELDS,
  PROVIDER_SELECTION,
  REDIRECT_PAYMENT_METHODS,
  REFERENCE_PREFIX,
  RETURN_URL,
  VALID_RESPONSE_CODES,
  WEBHOOK_URL,
} from '@odoo/addon-payment-worldline';

describe('payment_worldline constants (const.py)', () => {
  test('the default primary method is card', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES]).toEqual(['card']);
  });

  test('every redirect method has a Worldline product id', () => {
    for (const code of REDIRECT_PAYMENT_METHODS) {
      expect(typeof PAYMENT_METHODS_MAPPING[code]).toBe('number');
    }
  });

  test('the product ids are unique, so the inverse mapping is unambiguous', () => {
    const values = Object.values(PAYMENT_METHODS_MAPPING);
    expect(new Set(values).size).toBe(values.length);
  });

  test('the status groups are disjoint', () => {
    const all = Object.values(PAYMENT_STATUS_MAPPING).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  test('the status groups cover the documented Worldline statuses', () => {
    expect(PAYMENT_STATUS_MAPPING.pending).toContain('AUTHORIZATION_REQUESTED');
    expect(PAYMENT_STATUS_MAPPING.done).toEqual(['CAPTURED']);
    expect(PAYMENT_STATUS_MAPPING.cancel).toEqual(['CANCELLED']);
    expect(PAYMENT_STATUS_MAPPING.declined).toEqual(['REJECTED', 'REJECTED_CAPTURE']);
  });

  test('the provider code, routes and reference limits are the Odoo ones', () => {
    expect(PROVIDER_CODE).toBe('worldline');
    expect(RETURN_URL).toBe('/payment/worldline/return');
    expect(WEBHOOK_URL).toBe('/payment/worldline/webhook');
    expect(MAX_REFERENCE_LENGTH).toBe(30);
    expect(REFERENCE_PREFIX).toBe('WL');
  });

  test('the valid response codes are the handled ones', () => {
    expect(VALID_RESPONSE_CODES).toEqual({
      200: 'Successful',
      201: 'Created',
      402: 'Payment Rejected',
    });
  });
});

describe('payment.provider fields and data (payment_provider.py, data/)', () => {
  test('the five credential fields are declared', () => {
    expect(PROVIDER_FIELDS.map((field) => field.name)).toEqual([
      'worldline_pspid',
      'worldline_api_key',
      'worldline_api_secret',
      'worldline_webhook_key',
      'worldline_webhook_secret',
    ]);
  });

  test('every field is required for the Worldline provider and not copied', () => {
    for (const field of PROVIDER_FIELDS) {
      expect(field.requiredIfProvider).toBe('worldline');
      expect(field.copy).toBe(false);
    }
  });

  test('the secrets are restricted to the system group', () => {
    const restricted = PROVIDER_FIELDS.filter((field) => field.groups !== null);
    expect(restricted.map((field) => field.name)).toEqual([
      'worldline_api_secret',
      'worldline_webhook_secret',
    ]);
  });

  test('the provider selection and defaults match the data file', () => {
    expect(PROVIDER_SELECTION.worldline).toEqual({ label: 'Worldline', ondelete: 'set default' });
    expect(PROVIDER_DEFAULTS).toEqual({
      code: 'worldline',
      allowTokenization: true,
      redirectFormView: 'payment.generic_redirect_form',
    });
  });
});
