import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  HANDLED_WEBHOOK_EVENTS,
  PAYMENT_FAILURE_RETURN_ROUTE,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  PAYMENT_SUCCESS_RETURN_ROUTE,
  PROVIDER_CODE,
  SENSITIVE_KEYS,
  SUPPORTED_CURRENCY,
  VERIFICATION_EXEMPT_STATUSES,
  WEBHOOK_ROUTE,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_toss_payments/const.py.

describe('payment_toss_payments constants', () => {
  test('the provider code is toss_payments', () => {
    expect(PROVIDER_CODE).toBe('toss_payments');
  });

  test('the return and webhook routes are the Toss Payments paths', () => {
    expect(PAYMENT_SUCCESS_RETURN_ROUTE).toBe('/payment/toss-payments/success');
    expect(PAYMENT_FAILURE_RETURN_ROUTE).toBe('/payment/toss-payments/failure');
    expect(WEBHOOK_ROUTE).toBe('/payment/toss-payments/webhook');
  });

  test('KRW is the only supported currency', () => {
    expect(SUPPORTED_CURRENCY).toBe('KRW');
  });

  test('card is the only default primary payment method', () => {
    expect(DEFAULT_PAYMENT_METHOD_CODES).toEqual(new Set(['card']));
  });

  test('payment method codes map to the Toss Payments codes', () => {
    expect(PAYMENT_METHODS_MAPPING).toEqual({
      card: 'CARD',
      bank_transfer: 'TRANSFER',
      mobile: 'MOBILE_PHONE',
    });
  });

  test('transaction states map to the Toss Payments statuses', () => {
    expect(PAYMENT_STATUS_MAPPING).toEqual({
      done: 'DONE',
      canceled: 'EXPIRED',
      error: 'ABORTED',
    });
  });

  test('the verification-exempt statuses are kept although they are unused', () => {
    expect(VERIFICATION_EXEMPT_STATUSES).toEqual(new Set(['EXPIRED', 'ABORTED']));
  });

  test('only PAYMENT_STATUS_CHANGED webhook events are handled', () => {
    expect(HANDLED_WEBHOOK_EVENTS).toEqual(new Set(['PAYMENT_STATUS_CHANGED']));
  });

  test('the webhook secret is the sensitive key', () => {
    expect(SENSITIVE_KEYS).toEqual(new Set(['secret']));
  });
});
