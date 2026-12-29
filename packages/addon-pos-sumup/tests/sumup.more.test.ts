import { describe, expect, test } from 'bun:test';

import {
  buildCancelRequest,
  buildNotificationTokenPayload,
  buildNotificationUrl,
  buildPayRequest,
  buildRefundRequest,
  buildResolveTransactionRequest,
  buildResolveTransactionUrl,
  checkRefundGuard,
  extractPayErrorDetail,
  extractWebhookPayload,
  readNotificationToken,
  readResolvedTransactionId,
  routeWebhookNotification,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_sumup/models/pos_payment_method.py
//   _sumup_pair_reader            :18-52
//   _check_sumup_terminal_id      :87-123
//   create / write                :125-164
//   _check_sumup_access           :166-168
//   sumup_get_checkout_status     :170-185
//   _sumup_resolve_transaction_id :187-204
//   _sumup_notification_url       :206-217
//   sumup_pay                     :219-258
//   sumup_refund                  :260-294
//   sumup_cancel                  :296-310
// Controller: odoo-old/addons/pos_sumup/controllers/webhook.py:22-58
// Odoo tests: odoo-old/addons/pos_sumup/tests/test_sumup_payment_method.py

describe('sumup_pay (219-258)', () => {
  test('builds the checkout POST with minor-unit amount and return_url', () => {
    // Mirrors test_sumup_pay_sends_correct_request: 12.30 EUR (2 decimals) -> 1230.
    const req = buildPayRequest({
      merchantCode: 'MTEST01',
      terminalId: 'rdr_test123',
      apiKey: 'test_api_key',
      amount: 12.3,
      currencyName: 'EUR',
      minorUnit: 2,
      returnUrl: 'https://pos.example/pos_sumup/notification?token=abc',
    });
    expect(req.method).toBe('POST');
    expect(req.url).toBe(
      'https://api.sumup.com/v0.1/merchants/MTEST01/readers/rdr_test123/checkout',
    );
    expect(req.headers).toEqual({ Authorization: 'Bearer test_api_key' });
    expect(req.json).toEqual({
      total_amount: { currency: 'EUR', minor_unit: 2, value: 1230 },
      return_url: 'https://pos.example/pos_sumup/notification?token=abc',
    });
  });

  test('extracts pay error detail from errors.detail, else falls back to response text', () => {
    expect(extractPayErrorDetail({ errors: { detail: 'Nope' } }, 'raw')).toBe('Nope');
    expect(extractPayErrorDetail({ errors: {} }, 'raw body')).toBe('raw body');
    expect(extractPayErrorDetail(null, 'raw body')).toBe('raw body');
  });
});

describe('resolve transaction (187-204) and refund (260-294)', () => {
  test('builds the transactions lookup URL and reads the id', () => {
    expect(
      buildResolveTransactionUrl({ merchantCode: 'MTEST01', clientTransactionId: 'ctid1' }),
    ).toBe('https://api.sumup.com/v2.1/merchants/MTEST01/transactions?client_transaction_id=ctid1');
    const req = buildResolveTransactionRequest({
      merchantCode: 'MTEST01',
      apiKey: 'test_api_key',
      clientTransactionId: 'ctid1',
    });
    expect(req.method).toBe('GET');
    expect(req.headers.Authorization).toBe('Bearer test_api_key');
    expect(readResolvedTransactionId({ id: 'real_txn_1' })).toBe('real_txn_1');
    expect(readResolvedTransactionId({})).toBeNull();
  });

  test('refund guard rejects a transaction not paid with SumUp or an unresolved id', () => {
    expect(checkRefundGuard({ originalPaymentFound: false, resolvedTransactionId: null })).toEqual({
      ok: false,
      reason: 'not-sumup-payment',
    });
    expect(checkRefundGuard({ originalPaymentFound: true, resolvedTransactionId: null })).toEqual({
      ok: false,
      reason: 'transaction-not-found',
    });
    expect(checkRefundGuard({ originalPaymentFound: true, resolvedTransactionId: 'tx1' })).toEqual({
      ok: true,
    });
  });

  test('builds the refund POST with a positive minor-unit amount', () => {
    // Mirrors test_sumup_refund_sends_correct_request: -12.30 -> 1230.
    const req = buildRefundRequest({
      merchantCode: 'MTEST01',
      apiKey: 'test_api_key',
      transactionId: 'real_txn_1',
      amount: -12.3,
      minorUnit: 2,
    });
    expect(req).toEqual({
      method: 'POST',
      url: 'https://api.sumup.com/v1.0/merchants/MTEST01/payments/real_txn_1/refunds',
      headers: { Authorization: 'Bearer test_api_key' },
      json: { amount: 1230 },
      timeoutSeconds: 10,
    });
  });
});

describe('sumup_cancel (296-310)', () => {
  test('builds the terminate POST with the return_url', () => {
    expect(
      buildCancelRequest({
        merchantCode: 'MTEST01',
        terminalId: 'rdr_test123',
        apiKey: 'test_api_key',
        returnUrl: 'https://pos.example/pos_sumup/notification?token=abc',
      }),
    ).toEqual({
      method: 'POST',
      url: 'https://api.sumup.com/v0.1/merchants/MTEST01/readers/rdr_test123/terminate',
      headers: { Authorization: 'Bearer test_api_key' },
      json: { return_url: 'https://pos.example/pos_sumup/notification?token=abc' },
      timeoutSeconds: 10,
    });
  });
});

describe('notification URL/token payload (_sumup_notification_url:206-217)', () => {
  test('builds the payload and the return_url with the signed token', () => {
    expect(buildNotificationTokenPayload(42)).toEqual({ payment_method_id: 42 });
    expect(buildNotificationUrl({ baseUrl: 'https://pos.example', token: 'tok+en' })).toBe(
      'https://pos.example/pos_sumup/notification?token=tok%2Ben',
    );
    expect(buildNotificationUrl({ baseUrl: 'https://pos.example/', token: 't' })).toBe(
      'https://pos.example/pos_sumup/notification?token=t',
    );
  });
});

describe('webhook routing (controllers/webhook.py:22-58)', () => {
  test('extracts the payload object (defaults to empty object)', () => {
    expect(extractWebhookPayload({ payload: { status: 'successful' } })).toEqual({
      status: 'successful',
    });
    expect(extractWebhookPayload({})).toEqual({});
    expect(extractWebhookPayload(null)).toEqual({});
  });

  test('reads a verified token payload', () => {
    expect(readNotificationToken({ payment_method_id: 7 })).toEqual({ paymentMethodId: 7 });
    expect(readNotificationToken({})).toBeNull();
  });

  test('rejects an invalid token', () => {
    const decision = routeWebhookNotification({
      body: { payload: { client_transaction_id: 'ctid1', status: 'successful' } },
      tokenValid: false,
      decoded: null,
      paymentMethod: null,
    });
    expect(decision.kind).toBe('reject');
    if (decision.kind === 'reject') expect(decision.reason).toBe('invalid-token');
  });

  test('rejects an unknown or non-sumup payment method', () => {
    const base = {
      body: { payload: { client_transaction_id: 'ctid1' } },
      tokenValid: true,
      decoded: { paymentMethodId: 1 },
    };
    expect(routeWebhookNotification({ ...base, paymentMethod: null }).kind).toBe('reject');
    expect(
      routeWebhookNotification({ ...base, paymentMethod: { exists: false, provider: 'sumup' } }),
    ).toMatchObject({ kind: 'reject', reason: 'unknown-payment-method' });
    expect(
      routeWebhookNotification({ ...base, paymentMethod: { exists: true, provider: 'adyen' } }),
    ).toMatchObject({ kind: 'reject', reason: 'unknown-payment-method' });
  });

  test('notifies SUMUP_LATEST_RESPONSE for a valid SumUp payment method', () => {
    // Mirrors test_webhook_notification_notifies_the_bus.
    const decision = routeWebhookNotification({
      body: { payload: { client_transaction_id: 'ctid1', status: 'successful' } },
      tokenValid: true,
      decoded: { paymentMethodId: 99 },
      paymentMethod: { exists: true, provider: 'sumup' },
    });
    expect(decision).toEqual({
      kind: 'notify',
      paymentMethodId: 99,
      channel: 'SUMUP_LATEST_RESPONSE',
      payload: { client_transaction_id: 'ctid1', status: 'successful' },
    });
  });
});
