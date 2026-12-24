import { describe, expect, test } from 'bun:test';

import {
  extractAmountData,
  extractReference,
  getPaymentStatusDecision,
  getProviderReference,
  getSyncEndpoint,
  resolvePaymentMethodCode,
  stripReferenceSuffix,
  XENDIT_V3_API_VERSION,
} from '../index';

// Ported expectations of odoo-old/addons/payment_xendit/tests/test_payment_transaction.py.

describe('reference extraction', () => {
  // test_search_by_reference_falls_back_to_external_id
  test('reads reference_id, then external_id', () => {
    expect(extractReference({ reference_id: 'tx1' })).toBe('tx1');
    expect(extractReference({ external_id: 'tx1' })).toBe('tx1');
    expect(extractReference({ reference_id: 'tx1', external_id: 'old' })).toBe('tx1');
    expect(extractReference({})).toBeNull();
  });

  // test_search_by_reference_strips_suffixed_reference
  test('strips the random suffix Xendit appends', () => {
    expect(stripReferenceSuffix('INV/2026/000062_GiWjPj9h9K')).toBe('INV/2026/000062');
    expect(stripReferenceSuffix('tx1')).toBe('tx1');
    expect(stripReferenceSuffix('tx1_')).toBe('tx1');
    expect(stripReferenceSuffix('_tx1')).toBe('');
  });
});

describe('payment data extraction', () => {
  test('reads amount, currency and precision', () => {
    expect(extractAmountData({ amount: 11100, currency: 'IDR' })).toEqual({
      amount: 11100,
      currencyCode: 'IDR',
      precisionDigits: 0,
    });
    expect(extractAmountData({ authorized_amount: '42.5', currency: 'AFN' })).toEqual({
      amount: 42.5,
      currencyCode: 'AFN',
      precisionDigits: undefined,
    });
    expect(extractAmountData({ request_amount: 7 })).toEqual({
      amount: 7,
      currencyCode: null,
      precisionDigits: undefined,
    });
    // A zero amount is falsy in Python's `or` chain too.
    expect(extractAmountData({ amount: 0, request_amount: 7 }).amount).toBe(7);
  });

  // test_processing_legacy_charge_notification_confirms_transaction
  test('reads the provider reference by priority', () => {
    expect(getProviderReference({ payment_session_id: 'ps-1', id: 'x' })).toBe('ps-1');
    expect(getProviderReference({ payment_request_id: 'pr-1', id: 'x' })).toBe('pr-1');
    expect(getProviderReference({ id: 'charge-1' })).toBe('charge-1');
    expect(getProviderReference({})).toBeNull();
  });

  test('resolves the generic payment method code', () => {
    expect(resolvePaymentMethodCode('CARDS', null)).toBe('card');
    expect(resolvePaymentMethodCode('TOUCHNGO', null)).toBe('touch_n_go');
    expect(resolvePaymentMethodCode('SGQR', null)).toBe('paynow');
    expect(resolvePaymentMethodCode('UOB_FPX', null)).toBe('fpx');
    // KFH has a dedicated payment method, so it is not collapsed to fpx.
    expect(resolvePaymentMethodCode('KFH_FPX', null)).toBe('KFH');
    expect(resolvePaymentMethodCode('', 'CREDIT_CARD')).toBe('CREDIT_CARD');
    expect(resolvePaymentMethodCode(null, null)).toBe('');
  });
});

describe('payment status mapping', () => {
  // test_apply_updates_confirms_transaction
  test('confirms a completed payment', () => {
    expect(getPaymentStatusDecision({ status: 'COMPLETED', operation: 'online' })).toEqual({
      state: 'done',
    });
  });

  // test_apply_updates_pending_online_requires_action
  test('keeps an online 3DS charge pending', () => {
    expect(getPaymentStatusDecision({ status: 'REQUIRES_ACTION', operation: 'online' })).toEqual({
      state: 'pending',
    });
  });

  // test_apply_updates_fails_offline_requires_action
  test('fails an offline 3DS charge', () => {
    expect(getPaymentStatusDecision({ status: 'REQUIRES_ACTION', operation: 'offline' })).toEqual({
      state: 'error',
      error: 'requires-authentication',
    });
  });

  test('maps pending, cancel and error statuses', () => {
    expect(getPaymentStatusDecision({ status: 'ACTIVE', operation: 'online' }).state).toBe(
      'pending',
    );
    expect(getPaymentStatusDecision({ status: 'EXPIRED', operation: 'online' }).state).toBe(
      'cancel',
    );
    expect(
      getPaymentStatusDecision({
        status: 'FAILED',
        operation: 'online',
        failureReason: 'INSUFFICIENT_BALANCE',
      }),
    ).toEqual({ state: 'error', error: { reason: 'INSUFFICIENT_BALANCE' } });
    expect(getPaymentStatusDecision({ status: 'UNKNOWN', operation: 'online' }).state).toBeNull();
  });

  // test_processing_legacy_charge_notification_confirms_transaction (CAPTURED)
  test('confirms a legacy captured charge', () => {
    expect(getPaymentStatusDecision({ status: 'CAPTURED', operation: 'online' }).state).toBe(
      'done',
    );
  });
});

describe('status synchronization endpoint', () => {
  // test_sync_from_provider_checks_payment_request_for_token_operation
  test('uses the payment request endpoint for token payments', () => {
    expect(getSyncEndpoint('online_token', 'pr-64a8d9c614802d6c402cd82d')).toEqual({
      endpoint: 'v3/payment_requests/pr-64a8d9c614802d6c402cd82d',
      apiVersion: XENDIT_V3_API_VERSION,
    });
  });

  // test_sync_from_provider_checks_session_for_redirect_operation
  test('uses the session endpoint for redirects', () => {
    expect(getSyncEndpoint('online', 'ps-64a8f9c614802d6c402cd82d')).toEqual({
      endpoint: 'sessions/ps-64a8f9c614802d6c402cd82d',
    });
    expect(getSyncEndpoint('online', null)).toBeNull();
  });
});
