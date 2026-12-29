import { describe, expect, test } from 'bun:test';

import {
  CREDENTIAL_FIELDS,
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHOD_DEFINITIONS,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_RETURN_ROUTE,
  PAYMENT_STATUS_MAPPING,
  PROVIDER_CODE,
  PROVIDER_NAME,
  REDIRECT_FORM_VIEW,
  SUPPORTED_CURRENCIES,
  WEBHOOK_ROUTE,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_iyzico/const.py, data/*.xml,
// views/payment_provider_views.xml and models/payment_provider.py.

describe('const.py', () => {
  test('the provider code and label', () => {
    expect(PROVIDER_CODE).toBe('iyzico');
    expect(PROVIDER_NAME).toBe('Iyzico');
  });

  test('the return and webhook routes', () => {
    expect(PAYMENT_RETURN_ROUTE).toBe('/payment/iyzico/return');
    expect(WEBHOOK_ROUTE).toBe('/payment/iyzico/webhook');
  });

  test('the supported currencies are the Iyzico ISO 4217 list', () => {
    expect(SUPPORTED_CURRENCIES).toEqual(['CHF', 'EUR', 'GBP', 'IRR', 'NOK', 'RUB', 'TRY', 'USD']);
  });

  test('the default primary payment method is card', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES]).toEqual(['card']);
  });

  test('the payment method mapping is generic to Iyzico code', () => {
    expect(PAYMENT_METHODS_MAPPING).toEqual({
      amex: 'american_express',
      mastercard: 'master_card',
    });
  });

  test('the payment status mapping groups statuses by transaction state', () => {
    expect(PAYMENT_STATUS_MAPPING.pending).toEqual([
      'INIT_THREEDS',
      'CALLBACK_THREEDS',
      'INIT_BANK_TRANSFER',
      'INIT_CREDIT',
      'PENDING_CREDIT',
    ]);
    expect(PAYMENT_STATUS_MAPPING.done).toEqual(['SUCCESS']);
    expect(PAYMENT_STATUS_MAPPING.error).toEqual(['FAILURE']);
  });
});

describe('data XML selection maps', () => {
  test('the redirect form is the generic one', () => {
    expect(REDIRECT_FORM_VIEW).toBe('payment.generic_redirect_form');
  });

  test('the payment methods keep their names, codes and sequences', () => {
    expect(PAYMENT_METHOD_DEFINITIONS).toEqual([
      { code: 'bank_transfer', name: 'Bank Transfer', sequence: 1000, primaryCode: null },
      { code: 'card', name: 'Card', sequence: 10, primaryCode: null },
      { code: 'amex', name: 'American Express', sequence: 1000, primaryCode: 'card' },
      { code: 'mastercard', name: 'MasterCard', sequence: 50, primaryCode: 'card' },
      { code: 'troy', name: 'Troy', sequence: 1000, primaryCode: 'card' },
      { code: 'visa', name: 'VISA', sequence: 50, primaryCode: 'card' },
    ]);
  });

  test('the credential fields declare their requirements', () => {
    expect(CREDENTIAL_FIELDS).toEqual([
      {
        name: 'iyzico_key_id',
        label: 'Iyzico API Key',
        requiredIfProvider: 'iyzico',
        requiredWhenLive: true,
        copy: false,
        groups: null,
        widget: null,
      },
      {
        name: 'iyzico_key_secret',
        label: 'Iyzico Secret Key',
        requiredIfProvider: 'iyzico',
        requiredWhenLive: true,
        copy: false,
        groups: 'base.group_system',
        widget: 'password',
      },
    ]);
  });
});
