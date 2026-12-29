// Odoo 20 source: odoo-old/addons/pos_mollie/
// - models/pos_payment_method.py (request payloads, access, provider/actions)
// - controllers/webhook.py (webhook notification)
// - static/src/payment_mollie.js (status handling, refund matching, errors)
// - tests/test_mollie_payment_method.py (request shape evidence)
// - static/tests/unit/payment_mollie.test.js (status flow evidence)
import { describe, expect, test } from 'bun:test';

import {
  buildMollieWebhookNotification,
  canProcessMollieWebhook,
  extractMollieErrorMessage,
  findMollieOriginalPaymentId,
  interpretMolliePaymentStatus,
  isMollieExpiredStatus,
  isMollieFailedStatus,
  isMolliePaidStatus,
  isMolliePaymentInitiated,
  isMolliePaymentSettled,
  isMollieRefundInitiated,
  isMollieTerminalFailureStatus,
  shouldTreatMollieCancelAsSuccess,
} from '../index';

describe('webhook notification building (controllers/webhook.py)', () => {
  test('ignores invalid or missing references', () => {
    expect(
      canProcessMollieWebhook({
        payloadValid: false,
        paymentMethodExists: true,
        posSessionExists: true,
      }),
    ).toBe(false);
    expect(
      canProcessMollieWebhook({
        payloadValid: true,
        paymentMethodExists: false,
        posSessionExists: true,
      }),
    ).toBe(false);
    expect(
      canProcessMollieWebhook({
        payloadValid: true,
        paymentMethodExists: true,
        posSessionExists: false,
      }),
    ).toBe(false);
    expect(
      canProcessMollieWebhook({
        payloadValid: true,
        paymentMethodExists: true,
        posSessionExists: true,
      }),
    ).toBe(true);
  });

  test('builds a paid notification with card details', () => {
    expect(
      buildMollieWebhookNotification({
        paymentId: 'tr_123',
        payload: { paymentUuid: 'uuid-1', paymentMethodId: 9, posSessionId: 42 },
        paymentInfo: {
          status: 'paid',
          details: { cardFunding: 'credit', cardNumber: '1234', cardLabel: 'Visa' },
        },
      }),
    ).toEqual({
      session_id: 42,
      payment_id: 'tr_123',
      payment_uuid: 'uuid-1',
      status: 'paid',
      card_type: 'credit',
      card_no: '1234',
      card_brand: 'Visa',
    });
  });

  test('builds a failed/expired/canceled notification with status reason', () => {
    const reason = { message: 'Insufficient funds' };
    expect(
      buildMollieWebhookNotification({
        paymentId: 'tr_456',
        payload: { paymentUuid: 'uuid-2', paymentMethodId: 9, posSessionId: 42 },
        paymentInfo: { status: 'failed', statusReason: reason },
      }),
    ).toEqual({
      session_id: 42,
      payment_id: 'tr_456',
      payment_uuid: 'uuid-2',
      status: 'failed',
      status_reason: reason,
    });

    expect(
      buildMollieWebhookNotification({
        paymentId: 'tr_789',
        payload: { paymentUuid: 'uuid-3', paymentMethodId: 9, posSessionId: 42 },
        paymentInfo: { status: 'expired', statusReason: 'timeout' },
      }).status_reason,
    ).toBe('timeout');

    expect(
      buildMollieWebhookNotification({
        paymentId: 'tr_000',
        payload: { paymentUuid: 'uuid-4', paymentMethodId: 9, posSessionId: 42 },
        paymentInfo: { status: 'canceled', statusReason: undefined },
      }),
    ).toMatchObject({ status: 'canceled', status_reason: undefined });
  });

  test('keeps non-terminal notifications minimal', () => {
    expect(
      buildMollieWebhookNotification({
        paymentId: 'tr_open',
        payload: { paymentUuid: 'uuid-5', paymentMethodId: 9, posSessionId: 7 },
        paymentInfo: { status: 'open' },
      }),
    ).toEqual({
      session_id: 7,
      payment_id: 'tr_open',
      payment_uuid: 'uuid-5',
      status: 'open',
    });
  });
});

describe('status decisions (static/src/payment_mollie.js)', () => {
  test('classifies initiated/settled/terminal statuses', () => {
    expect(isMolliePaymentInitiated('open')).toBe(true);
    expect(isMolliePaymentInitiated('pending')).toBe(true);
    expect(isMolliePaymentInitiated('paid')).toBe(false);

    expect(isMollieRefundInitiated('queued')).toBe(true);
    expect(isMollieRefundInitiated('pending')).toBe(true);
    expect(isMollieRefundInitiated('refunded')).toBe(false);

    expect(isMolliePaymentSettled('open')).toBe(false);
    expect(isMolliePaymentSettled('paid')).toBe(true);

    expect(isMollieTerminalFailureStatus('canceled')).toBe(true);
    expect(isMollieTerminalFailureStatus('failed')).toBe(true);
    expect(isMollieTerminalFailureStatus('expired')).toBe(true);
    expect(isMollieTerminalFailureStatus('open')).toBe(false);
    expect(shouldTreatMollieCancelAsSuccess('canceled')).toBe(true);
    expect(shouldTreatMollieCancelAsSuccess('open')).toBe(false);
  });

  test('classifies paid/failed/expired flags', () => {
    expect(isMolliePaidStatus('paid')).toBe(true);
    expect(isMolliePaidStatus('open')).toBe(false);
    expect(isMollieFailedStatus('failed')).toBe(true);
    expect(isMollieExpiredStatus('expired')).toBe(true);
  });

  test('interprets a paid status notification', () => {
    expect(
      interpretMolliePaymentStatus({
        status: 'paid',
        card_no: '1234',
        card_brand: 'BRAND',
        card_type: 'TYPE',
      }),
    ).toEqual({
      successful: true,
      cardNo: '1234',
      cardBrand: 'BRAND',
      cardType: 'TYPE',
    });
  });

  test('interprets failed and expired notifications', () => {
    expect(
      interpretMolliePaymentStatus({
        status: 'failed',
        status_reason: { message: 'Test Mollie Error' },
      }),
    ).toEqual({
      successful: false,
      errorKind: 'failed',
      errorMessage: 'Test Mollie Error',
    });

    expect(interpretMolliePaymentStatus({ status: 'failed' })).toEqual({
      successful: false,
      errorKind: 'failed',
      errorMessage: undefined,
    });

    expect(interpretMolliePaymentStatus({ status: 'expired' })).toEqual({
      successful: false,
      errorKind: 'expired',
    });
  });

  test('non-success non-failure statuses resolve as unsuccessful without error kind', () => {
    expect(interpretMolliePaymentStatus({ status: 'canceled' })).toEqual({
      successful: false,
    });
  });
});

describe('refund matching and error extraction (static/src/payment_mollie.js)', () => {
  test('finds original mollie payment on refunded order within amount due', () => {
    expect(
      findMollieOriginalPaymentId({
        refundedOrderPayments: [
          { provider: 'adyen', amount: 10, transactionId: 'adyen-1' },
          { provider: 'mollie', amount: 10, transactionId: 'mol-1' },
        ],
        remainingDue: -10,
      }),
    ).toBe('mol-1');

    // amount must be <= abs(remainingDue)
    expect(
      findMollieOriginalPaymentId({
        refundedOrderPayments: [{ provider: 'mollie', amount: 20, transactionId: 'mol-1' }],
        remainingDue: -10,
      }),
    ).toBeNull();

    expect(
      findMollieOriginalPaymentId({ refundedOrderPayments: null, remainingDue: -10 }),
    ).toBeNull();
  });

  test('returns null when no matching mollie transaction exists', () => {
    expect(
      findMollieOriginalPaymentId({
        refundedOrderPayments: [{ provider: 'mollie', amount: 5, transactionId: undefined }],
        remainingDue: -5,
      }),
    ).toBeNull();
  });

  test('extracts error messages from strings and RPC errors', () => {
    expect(extractMollieErrorMessage('plain')).toBe('plain');
    expect(
      extractMollieErrorMessage({ name: 'RPC_ERROR', data: { message: 'rpc' }, message: 'x' }),
    ).toBe('rpc');
    expect(extractMollieErrorMessage({ name: 'RPC_ERROR', data: {}, message: 'x' })).toBe('');
    expect(extractMollieErrorMessage({ message: 'boom' })).toBe('boom');
    expect(extractMollieErrorMessage({})).toBe('');
  });
});
