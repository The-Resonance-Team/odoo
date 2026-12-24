import { describe, expect, test } from 'bun:test';

import {
  COUNTRY_LOCALES,
  CURRENCY_DECIMALS,
  CURRENCY_MAPPING,
  DEFAULT_PAYMENT_METHOD_CODES,
  ERROR_MESSAGE_MAPPING,
  isSupportedCountry,
  OAUTH_RETURN_ROUTE,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_RETURN_ROUTE,
  PROXY_URL,
  SUPPORTED_COUNTRIES,
  TRANSACTION_STATUS_MAPPING,
  WEBHOOK_ROUTE,
} from '@odoo/addon-payment-mercado-pago';

// const.py (Odoo 20 @ 67611077d3ee) is pure data; these cases assert every
// table against the source.
describe('const.py', () => {
  test('URLs and routes (const.py:7-11)', () => {
    expect(PROXY_URL).toBe('https://mercadopago.api.odoo.com/api/mercado_pago/');
    expect(PAYMENT_RETURN_ROUTE).toBe('/payment/mercado_pago/return');
    expect(OAUTH_RETURN_ROUTE).toBe('/payment/mercado_pago/oauth/return');
    expect(WEBHOOK_ROUTE).toBe('/payment/mercado_pago/webhook');
  });

  test('every supported country has a locale and a currency (const.py:15-40)', () => {
    expect(SUPPORTED_COUNTRIES).toEqual(['AR', 'BR', 'CL', 'CO', 'MX', 'PE', 'UY']);
    for (const country of SUPPORTED_COUNTRIES) {
      expect(COUNTRY_LOCALES[country]).toBeDefined();
      expect(CURRENCY_MAPPING[country]).toBeDefined();
    }
    expect(Object.keys(COUNTRY_LOCALES)).toHaveLength(7);
    expect(Object.keys(CURRENCY_MAPPING)).toHaveLength(7);
  });

  test('isSupportedCountry matches the Python set membership', () => {
    expect(isSupportedCountry('MX')).toBe(true);
    expect(isSupportedCountry('US')).toBe(false);
    expect(isSupportedCountry(null)).toBe(false);
    expect(isSupportedCountry(undefined)).toBe(false);
  });

  test('currency decimal overrides are exactly COP, HNL and NIO (const.py:45)', () => {
    expect(CURRENCY_DECIMALS).toEqual({ COP: 0, HNL: 0, NIO: 0 });
  });

  test('default payment method codes are the card set (const.py:48)', () => {
    expect(DEFAULT_PAYMENT_METHOD_CODES).toEqual(['card']);
  });

  test('payment method mapping (const.py:51-56)', () => {
    expect(PAYMENT_METHODS_MAPPING).toEqual({
      card: 'debit_card,credit_card,prepaid_card',
      paypal: 'digital_wallet',
      mastercard: 'master',
      mercado_pago_wallet: 'mercado_pago',
    });
  });

  test('transaction status mapping (const.py:60-65)', () => {
    expect(TRANSACTION_STATUS_MAPPING).toEqual({
      pending: ['pending', 'in_process', 'in_mediation', 'authorized'],
      done: ['approved', 'refunded'],
      canceled: ['cancelled', 'null'],
      error: ['rejected'],
    });
  });

  test('error message mapping has every source entry (const.py:69-115)', () => {
    expect(Object.keys(ERROR_MESSAGE_MAPPING)).toHaveLength(17);
    expect(ERROR_MESSAGE_MAPPING.accredited).toContain('statement descriptor');
    expect(ERROR_MESSAGE_MAPPING.cc_rejected_insufficient_amount).toBe(
      'Your card has not enough funds.',
    );
    expect(ERROR_MESSAGE_MAPPING.cc_rejected_other_reason).toBe(
      'Payment was not processed, use another card or contact issuer.',
    );
  });
});
