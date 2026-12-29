import { describe, expect, test } from 'bun:test';

import {
  CAPTURE_WEBHOOK_EVENTS,
  CHECKOUT_WEBHOOK_EVENTS,
  DEFAULT_PAYMENT_METHOD_CODES,
  MERCHANT_WEBHOOK_EVENTS,
  OAUTH_ODOO_CLIENT_ID,
  OAUTH_ODOO_PARTNER_ID,
  OAUTH_ODOO_TEST_CLIENT_ID,
  OAUTH_ODOO_TEST_PARTNER_ID,
  PAYMENT_STATUS_MAPPING,
  PAYPAL_ACCESS_TOKEN_EXPIRY_DEFAULT,
  PAYPAL_PROVIDER_CODE,
  PAYPAL_PROVIDER_FIELDS,
  PAYPAL_PROVIDER_SELECTION_LABEL,
  PAYPAL_TRANSACTION_FIELDS,
  SENSITIVE_KEYS,
  SUPPORTED_CURRENCIES,
  VAULTING_CAPABILITY,
  VAULT_WEBHOOK_EVENTS,
  WEBHOOK_ROUTE,
} from '@odoo/addon-payment-paypal';

describe('const.py', () => {
  test('supported currencies are the PayPal list without CNY', () => {
    expect(SUPPORTED_CURRENCIES).toContain('USD');
    expect(SUPPORTED_CURRENCIES).toContain('EUR');
    expect(SUPPORTED_CURRENCIES).not.toContain('CNY');
    expect(new Set(SUPPORTED_CURRENCIES).size).toBe(SUPPORTED_CURRENCIES.length);
    expect(SUPPORTED_CURRENCIES).toHaveLength(24);
  });

  test('default primary payment methods', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES]).toEqual(['paypal', 'card']);
  });

  test('transaction state to PayPal status mapping', () => {
    expect(PAYMENT_STATUS_MAPPING.pending).toContain('PAYER_ACTION_REQUIRED');
    expect(PAYMENT_STATUS_MAPPING.pending).toContain('APPROVED');
    expect(PAYMENT_STATUS_MAPPING.done).toEqual(['COMPLETED', 'CAPTURED']);
    expect(PAYMENT_STATUS_MAPPING.cancel).toEqual(['CANCELED', 'VOIDED']);
    expect(PAYMENT_STATUS_MAPPING.error).toEqual(['FAILED', 'DECLINED']);
  });

  test('webhook event lists', () => {
    expect(CHECKOUT_WEBHOOK_EVENTS).toHaveLength(4);
    expect(CAPTURE_WEBHOOK_EVENTS).toEqual(['PAYMENT.CAPTURE.COMPLETED', 'PAYMENT.CAPTURE.DENIED']);
    expect(VAULT_WEBHOOK_EVENTS).toEqual(['VAULT.PAYMENT-TOKEN.CREATED']);
    expect(MERCHANT_WEBHOOK_EVENTS).toEqual([
      'CUSTOMER.MERCHANT-INTEGRATION.SELLER-EMAIL-CONFIRMED',
    ]);
  });

  test('field lists, selection entry and defaults', () => {
    expect(PAYPAL_PROVIDER_CODE).toBe('paypal');
    expect(PAYPAL_PROVIDER_SELECTION_LABEL).toBe('PayPal');
    expect(PAYPAL_PROVIDER_FIELDS).toContain('paypal_client_secret');
    expect(PAYPAL_PROVIDER_FIELDS).toHaveLength(11);
    expect(PAYPAL_TRANSACTION_FIELDS).toEqual(['paypal_setup_token_ref', 'paypal_type']);
    expect(PAYPAL_ACCESS_TOKEN_EXPIRY_DEFAULT).toBe('1970-01-01');
  });

  test('routes, sensitive keys, capability and OAuth identifiers', () => {
    expect(WEBHOOK_ROUTE).toBe('/payment/paypal/webhook/');
    expect(SENSITIVE_KEYS.has('client_secret')).toBe(true);
    expect(VAULTING_CAPABILITY).toBe('PAYPAL_WALLET_VAULTING_ADVANCED');
    expect(OAUTH_ODOO_PARTNER_ID).toBe('NYQZQ556CZFVG');
    expect(OAUTH_ODOO_TEST_PARTNER_ID).toBe('QHZVTLZNWGSEW');
    expect(OAUTH_ODOO_CLIENT_ID.startsWith('BAA9Z9')).toBe(true);
    expect(OAUTH_ODOO_TEST_CLIENT_ID.startsWith('AUssUs')).toBe(true);
    expect(OAUTH_ODOO_CLIENT_ID).not.toBe(OAUTH_ODOO_TEST_CLIENT_ID);
  });
});
