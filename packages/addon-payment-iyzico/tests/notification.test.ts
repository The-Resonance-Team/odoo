import { describe, expect, test } from 'bun:test';

import {
  isBasketReferenceVerified,
  paymentDetailLocale,
  paymentDetailPayload,
  planRedirectNotification,
  planWebhookNotification,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_iyzico/controllers/main.py :24-103.
// Odoo's own tests: tests/test_processing_flows.py
// test_redirect_notification_triggers_processing,
// test_webhook_notification_triggers_processing and
// test_reject_notification_with_mismatching_reference, with the
// return_data/webhook_data of tests/common.py.

describe('planRedirectNotification (iyzico_return_from_payment)', () => {
  test('a token processes the tx_ref', () => {
    expect(planRedirectNotification({ token: 'dummy_token', tx_ref: 'SO042' })).toEqual({
      action: 'process',
      txRef: 'SO042',
      token: 'dummy_token',
    });
  });

  test('tx_ref defaults to the empty string', () => {
    expect(planRedirectNotification({ token: 'dummy_token' })).toEqual({
      action: 'process',
      txRef: '',
      token: 'dummy_token',
    });
  });

  test('a missing or empty token is ignored', () => {
    expect(planRedirectNotification({ tx_ref: 'SO042' })).toEqual({
      action: 'ignore',
      reason: 'missing-token',
    });
    expect(planRedirectNotification({ token: '' })).toEqual({
      action: 'ignore',
      reason: 'missing-token',
    });
  });
});

describe('planWebhookNotification (iyzico_webhook)', () => {
  test('a token processes the payment conversation id', () => {
    expect(
      planWebhookNotification({
        token: 'dummy_token',
        paymentConversationId: 'SO042',
        paymentId: '24232079',
        paymentStatus: 'SUCCESS',
      }),
    ).toEqual({ action: 'process', txRef: 'SO042', token: 'dummy_token' });
  });

  test('a missing conversation id is empty, which finds no transaction', () => {
    expect(planWebhookNotification({ token: 'dummy_token' })).toEqual({
      action: 'process',
      txRef: '',
      token: 'dummy_token',
    });
  });

  test('a missing token is ignored', () => {
    expect(planWebhookNotification({ paymentConversationId: 'SO042' })).toEqual({
      action: 'ignore',
      reason: 'missing-token',
    });
  });
});

describe('the detail request of _verify_and_process', () => {
  test('the locale is Turkish only for tr_TR', () => {
    expect(paymentDetailLocale('tr_TR')).toBe('tr');
    expect(paymentDetailLocale('en_US')).toBe('en');
    expect(paymentDetailLocale('fr_FR')).toBe('en');
  });

  test('the payload carries the locale and the token', () => {
    expect(paymentDetailPayload('tr', 'dummy_token')).toEqual({
      locale: 'tr',
      token: 'dummy_token',
    });
  });

  test('the basket id must equal the transaction reference', () => {
    expect(isBasketReferenceVerified('SO042', 'SO042')).toBe(true);
    expect(isBasketReferenceVerified('OTHER', 'SO042')).toBe(false);
    expect(isBasketReferenceVerified(undefined, 'SO042')).toBe(false);
    // Python compares without coercion.
    expect(isBasketReferenceVerified(42, '42')).toBe(false);
  });
});
