import { describe, expect, test } from 'bun:test';

import {
  SUMUP_API_URL,
  SUMUP_BUS_CHANNEL,
  SUMUP_HASH_SCOPE,
  SUMUP_NOTIFICATION_ROUTE,
  SUMUP_REQUEST_TIMEOUT_SECONDS,
  SUMUP_TOKEN_EXPIRATION_HOURS,
  applyPairedReader,
  buildCancelRequest,
  buildCheckoutStatusRequest,
  buildNotificationTokenPayload,
  buildNotificationUrl,
  buildPayRequest,
  buildRefundRequest,
  buildResolveTransactionRequest,
  buildResolveTransactionUrl,
  canAccessSumup,
  checkRefundGuard,
  checkTerminalIdConflict,
  extractPairingErrorDetail,
  extractPayErrorDetail,
  extractWebhookPayload,
  formatPairingError,
  formatTerminalConflict,
  getTerminalProviderSelection,
  hasPairingCode,
  planPairReader,
  readNotificationToken,
  readPairedReaderId,
  readResolvedTransactionId,
  resolveWritePairingInput,
  routeWebhookNotification,
  toMinorAmount,
  toRefundMinorAmount,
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

describe('constants', () => {
  test('match the Odoo addon values', () => {
    expect(SUMUP_API_URL).toBe('https://api.sumup.com');
    expect(SUMUP_NOTIFICATION_ROUTE).toBe('/pos_sumup/notification');
    expect(SUMUP_HASH_SCOPE).toBe('pos_sumup');
    expect(SUMUP_BUS_CHANNEL).toBe('SUMUP_LATEST_RESPONSE');
    expect(SUMUP_REQUEST_TIMEOUT_SECONDS).toBe(10);
    expect(SUMUP_TOKEN_EXPIRATION_HOURS).toBe(1);
  });
});

describe('getTerminalProviderSelection (pos_payment_method.py:59-60)', () => {
  test('appends the SumUp provider', () => {
    expect(getTerminalProviderSelection([['adyen', 'Adyen']])).toEqual([
      ['adyen', 'Adyen'],
      ['sumup', 'SumUp'],
    ]);
  });
});

describe('toMinorAmount / toRefundMinorAmount (sumup_pay:196-200, sumup_refund:245)', () => {
  test('scales by currency minor units like Odoo round(amount * 10**minor_unit)', () => {
    expect(toMinorAmount(12.3, 2)).toBe(1230);
    expect(toMinorAmount(10, 2)).toBe(1000);
    expect(toMinorAmount(1.234, 3)).toBe(1234);
  });

  test('refund amount is the absolute minor amount', () => {
    expect(toRefundMinorAmount(-12.3, 2)).toBe(1230);
    expect(toRefundMinorAmount(12.3, 2)).toBe(1230);
  });
});

describe('planPairReader / readPairedReaderId (_sumup_pair_reader:18-52, create/write)', () => {
  test('rejects a missing merchant code before calling SumUp', () => {
    const plan = planPairReader({
      merchantCode: '',
      apiKey: 'k',
      pairingCode: 'PAIR',
      name: 'Front',
    });
    expect(plan).toEqual({ ok: false, reason: 'missing-merchant-code' });
  });

  test('builds the pairing POST with the Odoo-prefixed reader name', () => {
    const plan = planPairReader({
      merchantCode: 'MTEST01',
      apiKey: 'test_api_key',
      pairingCode: 'PAIR123',
      name: 'Front',
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.request).toEqual({
      method: 'POST',
      url: 'https://api.sumup.com/v0.1/merchants/MTEST01/readers',
      headers: { Authorization: 'Bearer test_api_key' },
      json: { pairing_code: 'PAIR123', name: 'Odoo - Front' },
      timeoutSeconds: 10,
    });
  });

  test('reads the paired reader id from the response body', () => {
    expect(readPairedReaderId({ id: 'rdr_test123' })).toBe('rdr_test123');
    expect(readPairedReaderId({})).toBeNull();
    expect(readPairedReaderId(null)).toBeNull();
  });

  test('formats pairing errors like Odoo', () => {
    expect(extractPairingErrorDetail({ detail: 'Bad code' }, 'raw')).toBe('Bad code');
    expect(extractPairingErrorDetail({}, 'raw body')).toBe('raw body');
    expect(formatPairingError('Bad code')).toBe('Could not pair the reader: Bad code');
  });

  test('applyPairedReader stores the reader id and clears the one-time code', () => {
    const result = applyPairedReader({ name: 'Front', sumup_pairing_code: 'PAIR' }, 'rdr_1');
    expect(result.name).toBe('Front');
    expect(result.sumup_terminal_id).toBe('rdr_1');
    expect(result.sumup_pairing_code).toBe(false);
  });

  test('resolveWritePairingInput prefers vals over the record and names by display_name', () => {
    expect(
      resolveWritePairingInput(
        { sumupMerchantCode: 'M1', sumupApiKey: 'old', displayName: 'SumUp Main' },
        { sumupMerchantCode: 'M2', sumupPairingCode: 'PAIR' },
      ),
    ).toEqual({ merchantCode: 'M2', apiKey: 'old', pairingCode: 'PAIR', name: 'SumUp Main' });
    expect(hasPairingCode({ sumupPairingCode: 'PAIR' })).toBe(true);
    expect(hasPairingCode({ sumupPairingCode: false })).toBe(false);
  });
});

describe('checkTerminalIdConflict (_check_sumup_terminal_id:87-123)', () => {
  test('no conflict when there is no terminal id or no existing record', () => {
    expect(checkTerminalIdConflict({ terminalId: '', companyId: 1, existing: null })).toBeNull();
    expect(
      checkTerminalIdConflict({
        terminalId: 'rdr_x',
        companyId: 1,
        existing: null,
      }),
    ).toBeNull();
  });

  test('same-company conflict names the payment method', () => {
    const conflict = checkTerminalIdConflict({
      terminalId: 'rdr_test123',
      companyId: 1,
      existing: { companyId: 1, companyName: 'My Co', displayName: 'SumUp' },
    });
    expect(conflict).toEqual({
      reason: 'same-company',
      terminalId: 'rdr_test123',
      paymentMethodName: 'SumUp',
    });
    expect(formatTerminalConflict(conflict!)).toBe(
      'Reader rdr_test123 is already used on payment method SumUp.',
    );
  });

  test('cross-company conflict names the company and payment method', () => {
    const conflict = checkTerminalIdConflict({
      terminalId: 'rdr_test123',
      companyId: 2,
      existing: { companyId: 1, companyName: 'Other Co', displayName: 'SumUp' },
    });
    expect(conflict).toEqual({
      reason: 'other-company',
      terminalId: 'rdr_test123',
      companyName: 'Other Co',
      paymentMethodName: 'SumUp',
    });
    expect(formatTerminalConflict(conflict!)).toBe(
      'Reader rdr_test123 is already used in company Other Co on payment method SumUp.',
    );
  });
});

describe('canAccessSumup (_check_sumup_access:166-168)', () => {
  test('allows superuser or POS user group', () => {
    expect(canAccessSumup({ isSuperuser: true, hasPosUserGroup: false })).toBe(true);
    expect(canAccessSumup({ isSuperuser: false, hasPosUserGroup: true })).toBe(true);
    expect(canAccessSumup({ isSuperuser: false, hasPosUserGroup: false })).toBe(false);
  });
});

describe('sumup_get_checkout_status (170-185)', () => {
  test('builds the reader checkout GET request', () => {
    expect(
      buildCheckoutStatusRequest({
        merchantCode: 'MTEST01',
        terminalId: 'rdr_test123',
        apiKey: 'test_api_key',
        checkoutId: 'chk1',
      }),
    ).toEqual({
      method: 'GET',
      url: 'https://api.sumup.com/v0.1/merchants/MTEST01/readers/rdr_test123/checkout/chk1',
      headers: { Authorization: 'Bearer test_api_key' },
      timeoutSeconds: 10,
    });
  });
});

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
