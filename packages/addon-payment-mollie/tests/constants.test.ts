import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  MOLLIE_API_BASE_URL,
  PAYMENT_METHODS_MAPPING,
  PROVIDER_CODE,
  RETURN_URL,
  SUPPORTED_CURRENCIES,
  SUPPORTED_LOCALES,
  WEBHOOK_URL,
} from '@odoo/addon-payment-mollie';

// Ported from odoo-old/addons/payment_mollie/const.py and controllers/main.py.
describe('constants', () => {
  test('provider code and controller routes', () => {
    expect(PROVIDER_CODE).toBe('mollie');
    expect(MOLLIE_API_BASE_URL).toBe('https://api.mollie.com/v2/');
    expect(RETURN_URL).toBe('/payment/mollie/return');
    expect(WEBHOOK_URL).toBe('/payment/mollie/webhook');
  });

  test('supported locales keep the declared list', () => {
    expect(SUPPORTED_LOCALES).toHaveLength(21);
    expect(SUPPORTED_LOCALES[0]).toBe('en_US');
    expect(SUPPORTED_LOCALES).toContain('nl_BE');
    expect(SUPPORTED_LOCALES).toContain('lt_LT');
    expect(SUPPORTED_LOCALES).not.toContain('xx_XX');
  });

  test('supported currencies keep the declared list', () => {
    expect(SUPPORTED_CURRENCIES).toHaveLength(30);
    expect(SUPPORTED_CURRENCIES).toContain('EUR');
    expect(SUPPORTED_CURRENCIES).toContain('JPY');
    expect(SUPPORTED_CURRENCIES).not.toContain('BTC');
  });

  test('default primary methods and Mollie method mapping', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES]).toEqual(['card']);
    expect(PAYMENT_METHODS_MAPPING).toEqual({
      apple_pay: 'applepay',
      card: 'creditcard',
      bank_transfer: 'banktransfer',
      kbc_cbc: 'kbc',
      p24: 'przelewy24',
      sepa_direct_debit: 'directdebit',
    });
  });
});
