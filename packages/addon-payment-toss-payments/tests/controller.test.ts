import { describe, expect, test } from 'bun:test';

import {
  PAYMENT_STATUS_PAGE,
  planFailureReturn,
  planSuccessReturn,
  planWebhookEvent,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_toss_payments/controllers/main.py
// Odoo tests: addons/payment_toss_payments/tests/test_processing_flows.py

const REDIRECT = { action: 'redirect', target: '/payment/status' } as const;

const returnInput = {
  data: { orderId: 'tx-1', paymentKey: 'test-pk', amount: 750 },
  transactionFound: true,
  accessToken: 'token',
  accessTokenValid: true,
};

describe('planSuccessReturn', () => {
  test('no matching transaction redirects', () => {
    // _toss_payments_success_return (:23-25).
    expect(planSuccessReturn({ ...returnInput, transactionFound: false })).toEqual(REDIRECT);
  });

  test('a missing access token redirects', () => {
    // (:27-31).
    expect(planSuccessReturn({ ...returnInput, accessToken: null })).toEqual(REDIRECT);
  });

  test('an invalid access token redirects', () => {
    expect(planSuccessReturn({ ...returnInput, accessTokenValid: false })).toEqual(REDIRECT);
  });

  test('a valid return validates the amount then confirms the payment', () => {
    // (:33-49) and Odoo test test_returning_from_successful_payment_initiation_triggers_processing.
    const plan = planSuccessReturn(returnInput);
    expect(plan.action).toBe('validate-amount');
    if (plan.action !== 'validate-amount') return;
    expect(plan.amountData).toEqual({ totalAmount: 750 });
    expect(plan.whenValid).toEqual({
      action: 'confirm',
      method: 'POST',
      endpoint: '/v1/payments/confirm',
      payload: { orderId: 'tx-1', paymentKey: 'test-pk', amount: 750 },
      onConfirmed: { action: 'record' },
      onRejected: { action: 'set-error' },
    });
    expect(plan.whenInvalid).toEqual(REDIRECT);
  });

  test('the amount validation failure redirects', () => {
    // (:36-51) an error state after _validate_amount skips the confirmation.
    const plan = planSuccessReturn(returnInput);
    if (plan.action !== 'validate-amount') throw new Error('expected validation');
    expect(plan.whenInvalid.target).toBe(PAYMENT_STATUS_PAGE);
  });
});

describe('planFailureReturn', () => {
  const failureData = { code: 'ERR', message: 'Payment refused', orderId: 'tx-1' };

  test('no matching transaction redirects', () => {
    // _toss_payments_failure_return (:63-65).
    expect(
      planFailureReturn({ ...returnInput, data: failureData, transactionFound: false }),
    ).toEqual(REDIRECT);
  });

  test('a missing access token redirects', () => {
    expect(planFailureReturn({ ...returnInput, data: failureData, accessToken: null })).toEqual(
      REDIRECT,
    );
  });

  test('an invalid access token redirects', () => {
    expect(
      planFailureReturn({ ...returnInput, data: failureData, accessTokenValid: false }),
    ).toEqual(REDIRECT);
  });

  test('a valid failure sets the transaction in error', () => {
    // (:73-76) _set_error(f"{data['message']} ({data['code']})");
    // Odoo test test_returning_from_failing_payment_initiation_sets_transaction_in_error.
    expect(planFailureReturn({ ...returnInput, data: failureData })).toEqual({
      action: 'set-error',
      message: 'Payment refused (ERR)',
    });
  });
});

describe('planWebhookEvent', () => {
  const paymentData = {
    orderId: 'tx-1',
    paymentKey: 'test-pk',
    secret: 'test-secret',
    status: 'DONE',
  };
  const transaction = { reference: 'tx-1', paymentSecret: 'test-secret' };

  test('an unhandled event does nothing', () => {
    // _toss_payments_webhook (:94-95).
    expect(planWebhookEvent({ eventType: 'OTHER_EVENT', paymentData, transaction })).toEqual({
      action: 'none',
    });
  });

  test('a missing event type does nothing', () => {
    expect(planWebhookEvent({ eventType: null, paymentData, transaction })).toEqual({
      action: 'none',
    });
  });

  test('a handled event without a matching transaction does nothing', () => {
    // (:97-103).
    expect(
      planWebhookEvent({ eventType: 'PAYMENT_STATUS_CHANGED', paymentData, transaction: null }),
    ).toEqual({ action: 'none' });
  });

  test('a handled event without payment data does nothing', () => {
    expect(
      planWebhookEvent({ eventType: 'PAYMENT_STATUS_CHANGED', paymentData: null, transaction }),
    ).toEqual({ action: 'none' });
  });

  test('a stored secret schedules the signature check then records the data', () => {
    // (:104-107, :111-112) and Odoo tests test_webhook_notification_triggers_processing,
    // test_webhook_notification_triggers_signature_check.
    expect(
      planWebhookEvent({ eventType: 'PAYMENT_STATUS_CHANGED', paymentData, transaction }),
    ).toEqual({
      action: 'verify-signature',
      receivedSignature: 'test-secret',
      expectedSignature: 'test-secret',
      onValid: { action: 'record', paymentData },
    });
  });

  test('no stored secret fetches the payment data from the API', () => {
    // (:108-110, :115-129) and Odoo test
    // test_webhook_notification_without_stored_secret_records_fetched_payment_data.
    expect(
      planWebhookEvent({
        eventType: 'PAYMENT_STATUS_CHANGED',
        paymentData: { ...paymentData, secret: null },
        transaction: { reference: 'tx-1', paymentSecret: null },
      }),
    ).toEqual({
      action: 'fetch-payment-data',
      method: 'GET',
      endpoint: '/v1/payments/orders/tx-1',
      onFetched: { action: 'record-if-present' },
      onFailed: { action: 'ignore' },
    });
  });
});
