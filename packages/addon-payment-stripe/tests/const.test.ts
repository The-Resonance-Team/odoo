import { describe, expect, test } from 'bun:test';

import {
  API_VERSION,
  COUNTRY_MAPPING,
  CURRENCY_DECIMALS,
  DEFAULT_PAYMENT_METHOD_CODES,
  HANDLED_WEBHOOK_EVENTS,
  INDIAN_MANDATES_SUPPORTED_CURRENCIES,
  PAYMENT_METHODS_MAPPING,
  SENSITIVE_KEYS,
  STATUS_MAPPING,
  SUPPORTED_COUNTRIES,
} from '../index';

// Odoo 20 source: addons/payment_stripe/const.py.

describe('Stripe constants (const.py:5-145)', () => {
  test('the API version is the one implemented by the module', () => {
    expect(API_VERSION).toBe('2019-05-16');
  });

  test('card is the only default payment method', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES]).toEqual(['card']);
  });

  test('the payment method mapping transcribes every Odoo entry', () => {
    expect(PAYMENT_METHODS_MAPPING).toEqual({
      acss_direct_debit: 'acss_debit',
      ach_direct_debit: 'us_bank_account',
      bacs_direct_debit: 'bacs_debit',
      becs_direct_debit: 'au_becs_debit',
      sepa_direct_debit: 'sepa_debit',
      afterpay: 'afterpay_clearpay',
      clearpay: 'afterpay_clearpay',
      cash_app_pay: 'cashapp',
      mobile_pay: 'mobilepay',
    });
  });

  test('the Indian mandate currencies are the Odoo list', () => {
    expect([...INDIAN_MANDATES_SUPPORTED_CURRENCIES]).toEqual([
      'USD',
      'EUR',
      'GBP',
      'SGD',
      'CAD',
      'CHF',
      'SEK',
      'AED',
      'JPY',
      'NOK',
      'MYR',
      'HKD',
    ]);
    expect(INDIAN_MANDATES_SUPPORTED_CURRENCIES.has('INR')).toBe(false);
  });

  test('status groups map to the documented Stripe statuses', () => {
    expect(STATUS_MAPPING).toEqual({
      draft: ['requires_confirmation', 'requires_action'],
      pending: ['processing', 'pending'],
      authorized: ['requires_capture'],
      done: ['succeeded'],
      cancel: ['canceled'],
      error: ['requires_payment_method', 'failed'],
    });
  });

  test('the handled webhook events are the Odoo list', () => {
    expect(HANDLED_WEBHOOK_EVENTS).toHaveLength(8);
    expect(HANDLED_WEBHOOK_EVENTS).toContain('payment_intent.succeeded');
    expect(HANDLED_WEBHOOK_EVENTS).toContain('charge.refund.updated');
  });

  test('the supported countries match the Stripe availability list', () => {
    expect(SUPPORTED_COUNTRIES.has('US')).toBe(true);
    expect(SUPPORTED_COUNTRIES.has('RE')).toBe(false); // Mapped to FR first.
    expect(SUPPORTED_COUNTRIES.has('IN')).toBe(false);
    expect(SUPPORTED_COUNTRIES.size).toBe(46);
  });

  test('outlying territories map to their parent territory', () => {
    expect(COUNTRY_MAPPING).toEqual({ MQ: 'FR', GP: 'FR', GF: 'FR', RE: 'FR', YT: 'FR', MF: 'FR' });
  });

  test('only Stripe-specific currency decimals are listed', () => {
    expect(CURRENCY_DECIMALS).toEqual({ ISK: 2, UGX: 2, MGA: 0 });
  });

  test('the sensitive keys are the Stripe secrets', () => {
    expect([...SENSITIVE_KEYS]).toEqual(['client_secret', 'secret']);
  });
});
