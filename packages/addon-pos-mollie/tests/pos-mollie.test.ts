// Odoo 20 source: odoo-old/addons/pos_mollie/
// - models/pos_payment_method.py (request payloads, access, provider/actions)
// - controllers/webhook.py (webhook notification)
// - static/src/payment_mollie.js (status handling, refund matching, errors)
// - tests/test_mollie_payment_method.py (request shape evidence)
// - static/tests/unit/payment_mollie.test.js (status flow evidence)
import { describe, expect, test } from 'bun:test';

import {
  MOLLIE_DEFAULT_LOCALE,
  MOLLIE_PROVIDER_CODE,
  MOLLIE_SELF_ORDER_ACTIONS,
  MOLLIE_SUPPORTED_LOCALES,
  MOLLIE_WEBHOOK_EXPIRATION_HOURS,
  MOLLIE_WEBHOOK_ROUTE,
  MOLLIE_WEBHOOK_SIGNATURE,
  appendMollieSelfOrderActions,
  appendMollieTerminalProvider,
  buildMollieDescription,
  buildMolliePaymentRequest,
  buildMollieRefundRequest,
  buildMollieWebhookNotification,
  buildMollieWebhookPayloadToSign,
  buildMollieWebhookUrl,
  canAccessMolliePayment,
  canProcessMollieWebhook,
  extractMollieErrorMessage,
  findMollieOriginalPaymentId,
  formatMollieAmount,
  hasMollieApiKey,
  interpretMolliePaymentStatus,
  isMollieExpiredStatus,
  isMollieFailedStatus,
  isMolliePaidStatus,
  isMolliePaymentInitiated,
  isMolliePaymentSettled,
  isMollieRefundInitiated,
  isMollieTerminalFailureStatus,
  resolveMollieLocale,
  shouldTreatMollieCancelAsSuccess,
} from '../index';

describe('constants and selection helpers (pos_payment_method.py)', () => {
  test('exposes Mollie provider code and webhook/signature metadata', () => {
    expect(MOLLIE_PROVIDER_CODE).toBe('mollie');
    expect(MOLLIE_WEBHOOK_ROUTE).toBe('/pos_mollie/webhook');
    expect(MOLLIE_WEBHOOK_SIGNATURE).toEqual({
      scope: 'pos_mollie',
      expirationHours: 27,
    });
    expect(MOLLIE_WEBHOOK_EXPIRATION_HOURS).toBe(27);
  });

  test('appends the mollie terminal provider selection', () => {
    expect(appendMollieTerminalProvider(['adyen'])).toEqual(['adyen', 'mollie']);
    expect(appendMollieTerminalProvider([])).toEqual(['mollie']);
  });

  test('appends mollie self-order actions', () => {
    expect(appendMollieSelfOrderActions(['other'])).toEqual([
      'other',
      'mollie_create_payment',
      'mollie_create_refund',
      'mollie_cancel_payment',
      'mollie_get_payment',
    ]);
    expect(MOLLIE_SELF_ORDER_ACTIONS).toHaveLength(4);
  });

  test('access is allowed for superuser or POS user group', () => {
    expect(canAccessMolliePayment({ isSuperuser: true, hasPosUserGroup: false })).toBe(true);
    expect(canAccessMolliePayment({ isSuperuser: false, hasPosUserGroup: true })).toBe(true);
    expect(canAccessMolliePayment({ isSuperuser: false, hasPosUserGroup: false })).toBe(false);
  });

  test('API key is required before creating a payment', () => {
    expect(hasMollieApiKey('mockApiKey')).toBe(true);
    expect(hasMollieApiKey('')).toBe(false);
    expect(hasMollieApiKey(null)).toBe(false);
    expect(hasMollieApiKey(undefined)).toBe(false);
  });
});

describe('locale and amount formatting (pos_payment_method.py, payment_mollie const)', () => {
  test('uses the user locale when supported, else falls back to en_US', () => {
    expect(resolveMollieLocale('fr_BE')).toBe('fr_BE');
    expect(resolveMollieLocale('en_US')).toBe('en_US');
    expect(resolveMollieLocale('xx_XX')).toBe(MOLLIE_DEFAULT_LOCALE);
    expect(resolveMollieLocale(null)).toBe('en_US');
    expect(resolveMollieLocale(undefined)).toBe('en_US');
  });

  test('ships the Mollie supported locale list from payment_mollie', () => {
    expect(MOLLIE_SUPPORTED_LOCALES).toContain('en_US');
    expect(MOLLIE_SUPPORTED_LOCALES).toContain('nl_NL');
    expect(MOLLIE_SUPPORTED_LOCALES).toContain('lt_LT');
    expect(MOLLIE_SUPPORTED_LOCALES).toHaveLength(21);
  });

  test('formats amounts with the currency decimal places', () => {
    expect(formatMollieAmount(5, 2)).toBe('5.00');
    expect(formatMollieAmount(5.1, 2)).toBe('5.10');
    expect(formatMollieAmount(1234.5, 3)).toBe('1234.500');
    expect(formatMollieAmount(0, 0)).toBe('0');
  });
});

describe('payment/refund request payloads (pos_payment_method.py + Odoo test)', () => {
  test('builds the create-payment payload like Odoo', () => {
    // Mirrors test_mollie_payment_method.py::test_payment
    const payload = buildMolliePaymentRequest({
      amount: 5,
      currencyName: 'USD',
      decimalPlaces: 2,
      paymentUuid: 'uuid',
      posSessionId: 1,
      locale: 'en_US',
      baseUrl: 'https://pos.example.com',
      webhookPayload: 'signed',
      terminalId: 'MOLLIE123',
    });

    expect(payload.amount).toEqual({ currency: 'USD', value: '5.00' });
    expect(payload.description).toBe('pos_session_id=1,payment_uuid=uuid');
    expect(payload.method).toBe('pointofsale');
    expect(payload.terminalId).toBe('MOLLIE123');
    expect(payload.redirectUrl).toBe('https://pos.example.com');
    expect(payload.locale).toBe('en_US');
    expect(payload.webhookUrl).toBe('https://pos.example.com/pos_mollie/webhook?payload=signed');
  });

  test('falls back locale and builds signed-payload object', () => {
    const request = buildMolliePaymentRequest({
      amount: 10,
      currencyName: 'EUR',
      decimalPlaces: 2,
      paymentUuid: 'u-1',
      posSessionId: 99,
      locale: 'pt_BR',
      baseUrl: 'https://shop.example',
      webhookPayload: 'abc',
      terminalId: 'TERM-1',
    });
    expect(request.locale).toBe('en_US');
    expect(request.redirectUrl).toBe('https://shop.example');

    expect(
      buildMollieWebhookPayloadToSign({
        paymentUuid: 'u-1',
        paymentMethodId: 7,
        posSessionId: 99,
      }),
    ).toEqual({
      payment_uuid: 'u-1',
      payment_method_id: 7,
      pos_session_id: 99,
    });
  });

  test('builds the refund payload like Odoo', () => {
    // Mirrors test_mollie_payment_method.py::test_refund
    const payload = buildMollieRefundRequest({
      originalPaymentId: 'test',
      amount: 5,
      currencyName: 'USD',
      decimalPlaces: 2,
      paymentUuid: 'uuid',
      posSessionId: 1,
    });

    expect(payload).toEqual({
      amount: { currency: 'USD', value: '5.00' },
      description: 'pos_session_id=1,payment_uuid=uuid',
    });
  });

  test('description and webhook url helpers are stable', () => {
    expect(buildMollieDescription({ posSessionId: 1, paymentUuid: 'uuid' })).toBe(
      'pos_session_id=1,payment_uuid=uuid',
    );
    expect(buildMollieWebhookUrl('https://base', 'p+s=/=')).toBe(
      'https://base/pos_mollie/webhook?payload=p%2Bs%3D%2F%3D',
    );
  });
});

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
