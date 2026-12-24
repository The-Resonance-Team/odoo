import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  FALLBACK_PAYMENT_METHOD_CODES,
  HANDLED_WEBHOOK_EVENTS,
  MANDATE_MAX_AMOUNT,
  OAUTH_SUPPORTED_COUNTRY_CODES,
  OAUTH_URL,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  REDIRECT_PAYMENT_METHOD_CODES,
  SUPPORTED_CURRENCIES,
  paymentStatusGroup,
} from '@odoo/addon-payment-razorpay';

// const.py (Odoo 20 @ 67611077d3ee).
describe('const.py', () => {
  test('the currency list has every Odoo entry', () => {
    expect(SUPPORTED_CURRENCIES).toHaveLength(92);
    for (const code of ['INR', 'USD', 'EUR', 'AED', 'ZAR']) {
      expect(SUPPORTED_CURRENCIES).toContain(code);
    }
    // The provider test uses base.AFN as an unsupported currency.
    expect(SUPPORTED_CURRENCIES).not.toContain('AFN');
  });

  test('OAuth is enabled in India only', () => {
    expect(OAUTH_SUPPORTED_COUNTRY_CODES).toEqual(['IN']);
    expect(OAUTH_URL).toBe('https://razorpay.api.odoo.com/api/razorpay/');
  });

  test('the payment method sets and mapping', () => {
    expect(DEFAULT_PAYMENT_METHOD_CODES).toEqual(new Set(['card']));
    expect(FALLBACK_PAYMENT_METHOD_CODES).toEqual(
      new Set(['emi_india', 'fpx', 'paylater_india', 'wallets_india']),
    );
    expect(REDIRECT_PAYMENT_METHOD_CODES).toEqual(new Set(['fpx']));
    expect(PAYMENT_METHODS_MAPPING).toEqual({
      wallets_india: 'wallet',
      paylater_india: 'paylater',
      emi_india: 'emi',
    });
  });

  test('the mandate caps', () => {
    expect(MANDATE_MAX_AMOUNT).toEqual({ card: 1000000, upi: 100000 });
  });

  test('payment statuses map to their transaction state group', () => {
    expect(PAYMENT_STATUS_MAPPING.done).toEqual(['captured', 'refunded', 'processed']);
    expect(paymentStatusGroup('created')).toBe('pending');
    expect(paymentStatusGroup('pending')).toBe('pending');
    expect(paymentStatusGroup('authorized')).toBe('authorized');
    expect(paymentStatusGroup('captured')).toBe('done');
    expect(paymentStatusGroup('refunded')).toBe('done');
    expect(paymentStatusGroup('processed')).toBe('done');
    expect(paymentStatusGroup('failed')).toBe('error');
    expect(paymentStatusGroup('unknown')).toBeNull();
    expect(paymentStatusGroup(null)).toBeNull();
  });

  test('the handled webhook events', () => {
    expect(HANDLED_WEBHOOK_EVENTS).toEqual([
      'payment.authorized',
      'payment.captured',
      'payment.failed',
      'refund.failed',
      'refund.processed',
    ]);
  });
});
