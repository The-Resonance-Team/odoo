// Odoo 20 source: odoo-old/addons/pos_razorpay (pinned 67611077d3ee).
import { describe, expect, test } from 'bun:test';

import {
  RAZORPAY_ADD_LINE_BLOCKED_MESSAGE,
  RAZORPAY_CANCEL_SUCCESS_MESSAGE,
  RAZORPAY_DECODE_ERROR_MESSAGE,
  RAZORPAY_DEFAULT_CANCEL_ERROR,
  RAZORPAY_DEFAULT_PAYMENT_ERROR,
  RAZORPAY_DEFAULT_REFUND_ERROR,
  RAZORPAY_DEFAULT_STATUS_ERROR,
  RAZORPAY_GMT55_OFFSET_MS,
  RAZORPAY_INACTIVITY_TIMEOUT_MS,
  RAZORPAY_NEGATIVE_AMOUNT_ERROR,
  RAZORPAY_PARTIAL_REFUND_PENDING_ERROR,
  RAZORPAY_POLL_TIMEOUT_MS,
  RAZORPAY_ALREADY_REFUNDED_ERROR,
  RAZORPAY_ALREADY_VOIDED_ERROR,
  RAZORPAY_QUEUE_MESSAGE,
  RAZORPAY_REFERENCE_MISMATCH_ERROR,
  RAZORPAY_TXN_FAILED_MESSAGE,
  addRazorpayProviderSelection,
  buildRazorpayPaymentRequestBody,
  buildRazorpayReferenceHashInput,
  buildRazorpayReferenceId,
  buildRazorpayRequestParameters,
  canProcessRazorpayPayment,
  checkRazorpayTerminalCurrency,
  computeRazorpayRefundLineAmount,
  decideRazorpayRefundAction,
  formatRazorpayUtcIso,
  getRazorpayBaseUrl,
  getRazorpayEndpointUrl,
  hashRazorpayReference,
  isRazorpayCurrencyAllowed,
  isRazorpayReferenceMatch,
  mapRazorpayTransportError,
  normalizeAllowedPaymentMode,
  normalizeRazorpayCancelResponse,
  normalizeRazorpayPaymentResponse,
  normalizeRazorpayRefundResponse,
  normalizeRazorpayStatusResponse,
  planRazorpayAutoRefundLines,
  razorpayCreatedTimeToUtcMs,
  razorpayRefundErrorMessage,
  selectRazorpayRefundOriginalLine,
  shouldBlockNewRazorpayRefundLine,
  toRazorpayConfig,
} from '../index';

describe('provider and currency (pos_payment_method.py)', () => {
  test('adds razorpay to terminal provider selection', () => {
    expect(addRazorpayProviderSelection([['adyen', 'Adyen']])).toEqual([
      ['adyen', 'Adyen'],
      ['razorpay', 'Razorpay'],
    ]);
  });

  test('razorpay terminal is only valid for INR', () => {
    expect(isRazorpayCurrencyAllowed('INR')).toBe(true);
    expect(isRazorpayCurrencyAllowed('USD')).toBe(false);
    expect(
      checkRazorpayTerminalCurrency([
        { paymentProvider: 'razorpay', companyCurrencyName: 'INR' },
        { paymentProvider: 'cash', companyCurrencyName: 'USD' },
      ]),
    ).toBe(true);
    expect(
      checkRazorpayTerminalCurrency([
        { paymentProvider: 'razorpay', companyCurrencyName: 'USD' },
      ]),
    ).toBe(false);
  });
});

describe('request config (razorpay_pos_request.py)', () => {
  test('endpoint base switches by type and test mode', () => {
    expect(getRazorpayBaseUrl('pay', true)).toBe('https://demo.ezetap.com/api/3.0/p2padapter/');
    expect(getRazorpayBaseUrl('status', false)).toBe('https://www.ezetap.com/api/3.0/p2padapter/');
    expect(getRazorpayBaseUrl('unified/refund', true)).toBe('https://demo.ezetap.com/api/2.0/payment/');
    expect(getRazorpayBaseUrl('void', false)).toBe('https://www.ezetap.com/api/2.0/payment/');
    expect(getRazorpayEndpointUrl('cancel', true)).toBe(
      'https://demo.ezetap.com/api/3.0/p2padapter/cancel',
    );
  });

  test('builds base parameters and payment body', () => {
    const config = toRazorpayConfig({
      razorpay_tid: '7000012300',
      razorpay_username: '1234500121',
      razorpay_api_key: 'key',
      razorpay_allowed_payment_modes: 'upi',
      razorpay_test_mode: true,
    });
    expect(buildRazorpayRequestParameters(config)).toEqual({
      username: '1234500121',
      appKey: 'key',
    });
    expect(buildRazorpayPaymentRequestBody(config, { includePaymentMode: true })).toEqual({
      pushTo: { deviceId: '7000012300|ezetap_android' },
      username: '1234500121',
      appKey: 'key',
      mode: 'UPI',
    });
    expect(buildRazorpayPaymentRequestBody(config, { includePaymentMode: false })).toEqual({
      pushTo: { deviceId: '7000012300|ezetap_android' },
      username: '1234500121',
      appKey: 'key',
    });
  });

  test('normalizes unknown allowed mode to all', () => {
    expect(normalizeAllowedPaymentMode('CARD')).toBe('all');
    expect(normalizeAllowedPaymentMode('card')).toBe('card');
    expect(normalizeAllowedPaymentMode(undefined)).toBe('all');
  });
});

describe('response normalization (pos_payment_method.py)', () => {
  test('payment request success returns p2pRequestId as string', () => {
    expect(normalizeRazorpayPaymentResponse({ success: true, p2pRequestId: 123 })).toEqual({
      success: true,
      p2pRequestId: '123',
    });
    expect(normalizeRazorpayPaymentResponse({ success: false, errorMessage: 'boom' })).toEqual({
      error: 'boom',
    });
    expect(normalizeRazorpayPaymentResponse({ success: false })).toEqual({
      error: RAZORPAY_DEFAULT_PAYMENT_ERROR,
    });
  });

  test('status maps AUTHORIZED done payload', () => {
    const res = normalizeRazorpayStatusResponse({
      success: true,
      status: 'AUTHORIZED',
      messageCode: 'P2P_DEVICE_TXN_DONE',
      authCode: 'A1',
      cardLastFourDigit: '1234',
      externalRefNumber: 'ext',
      reverseReferenceNumber: 'rev',
      txnId: 'tx1',
      paymentMode: 'CARD',
      paymentCardType: 'DEBIT',
      paymentCardBrand: 'VISA',
      nameOnCard: 'John Doe',
      acquirerCode: 'HDFC',
      createdTime: 1000,
      p2pRequestId: 'p2p',
      settlementStatus: 'PENDING',
    });
    expect(res).toMatchObject({
      status: 'AUTHORIZED',
      authCode: 'A1',
      externalRefNumber: 'ext',
      reverseReferenceNumber: 'rev',
      txnId: 'tx1',
      p2pRequestId: 'p2p',
      settlementStatus: 'PENDING',
    });
  });

  test('status maps voided/refunded, failed/canceled and queued states', () => {
    expect(
      normalizeRazorpayStatusResponse({
        success: true,
        status: 'VOIDED',
        messageCode: 'P2P_DEVICE_TXN_DONE',
        settlementStatus: 'SETTLED',
      }),
    ).toEqual({ status: 'VOIDED', settlementStatus: 'SETTLED' });

    expect(
      normalizeRazorpayStatusResponse({
        success: true,
        status: 'FAILED',
        messageCode: 'P2P_DEVICE_FAIL',
        message: 'nope',
      }),
    ).toEqual({ error: 'nope', payment_messageCode: 'P2P_DEVICE_FAIL' });

    expect(
      normalizeRazorpayStatusResponse({
        success: true,
        status: 'PENDING',
        messageCode: 'P2P_DEVICE_CANCELED',
      }),
    ).toEqual({ error: RAZORPAY_TXN_FAILED_MESSAGE, payment_messageCode: 'P2P_DEVICE_CANCELED' });

    expect(
      normalizeRazorpayStatusResponse({ success: true, status: 'PENDING', messageCode: 'P2P_STATUS_QUEUED' }),
    ).toEqual({ status: 'QUEUED' });
    expect(
      normalizeRazorpayStatusResponse({ success: true, status: 'PENDING', messageCode: 'P2P_DEVICE_RECEIVED' }),
    ).toEqual({ status: 'RECEIVED' });
  });

  test('status default error when response is not recognized', () => {
    expect(normalizeRazorpayStatusResponse({ success: false, errorMessage: 'x' })).toEqual({ error: 'x' });
    expect(normalizeRazorpayStatusResponse({ success: true, status: 'PENDING', messageCode: 'OTHER' })).toEqual({
      error: RAZORPAY_DEFAULT_STATUS_ERROR,
    });
  });

  test('cancel success is reported as error message (Odoo behavior)', () => {
    expect(normalizeRazorpayCancelResponse({ success: true })).toEqual({
      error: RAZORPAY_CANCEL_SUCCESS_MESSAGE,
    });
    expect(normalizeRazorpayCancelResponse({ success: false, errorMessage: 'bad' })).toEqual({
      errorMessage: 'bad',
    });
    expect(normalizeRazorpayCancelResponse({ success: false })).toEqual({
      errorMessage: RAZORPAY_DEFAULT_CANCEL_ERROR,
    });
  });

  test('refund response maps fields and errors', () => {
    expect(
      normalizeRazorpayRefundResponse({
        success: true,
        status: 'REFUNDED',
        authCode: 'D12345',
        cardLastFourDigit: '1234',
        externalRefNumber: 'ext',
        reverseReferenceNumber: 'rev',
        txnId: 'tx',
        paymentMode: 'CARD',
        postingDate: 99,
      }),
    ).toMatchObject({ status: 'REFUNDED', authCode: 'D12345', txnId: 'tx', postingDate: 99 });
    expect(normalizeRazorpayRefundResponse({ success: false })).toEqual({
      error: RAZORPAY_DEFAULT_REFUND_ERROR,
    });
  });

  test('transport/decode error mapping', () => {
    expect(mapRazorpayTransportError('decode', 'ignored')).toEqual({
      error: RAZORPAY_DECODE_ERROR_MESSAGE,
      errorMessage: RAZORPAY_DECODE_ERROR_MESSAGE,
    });
    expect(mapRazorpayTransportError('request', 'timeout')).toEqual({
      error: 'timeout',
      errorMessage: 'timeout',
    });
  });
});

describe('refund decisions (payment_razorpay.js)', () => {
  test('settled authorized -> refund; pending authorized full amount -> void', () => {
    expect(
      decideRazorpayRefundAction({
        paymentSettlementStatus: 'SETTLED',
        paymentStatus: 'AUTHORIZED',
        amount: 10,
        originalAmount: 10,
      }),
    ).toEqual({ kind: 'refund' });
    expect(
      decideRazorpayRefundAction({
        paymentSettlementStatus: 'PENDING',
        paymentStatus: 'AUTHORIZED',
        amount: 10,
        originalAmount: 10,
      }),
    ).toEqual({ kind: 'void' });
  });

  test('pending partial refund is blocked', () => {
    const action = decideRazorpayRefundAction({
      paymentSettlementStatus: 'PENDING',
      paymentStatus: 'AUTHORIZED',
      amount: 5,
      originalAmount: 10,
    });
    expect(action).toEqual({ kind: 'error', code: 'partial_pending' });
    expect(razorpayRefundErrorMessage(action)).toBe(RAZORPAY_PARTIAL_REFUND_PENDING_ERROR);
  });

  test('already voided/refunded are rejected', () => {
    expect(
      razorpayRefundErrorMessage(
        decideRazorpayRefundAction({
          paymentSettlementStatus: 'SETTLED',
          paymentStatus: 'VOIDED',
          amount: 1,
          originalAmount: 1,
        }),
      ),
    ).toBe(RAZORPAY_ALREADY_VOIDED_ERROR);
    expect(
      razorpayRefundErrorMessage(
        decideRazorpayRefundAction({
          paymentSettlementStatus: 'SETTLED',
          paymentStatus: 'AUTHORIZED_REFUNDED',
          amount: 1,
          originalAmount: 1,
        }),
      ),
    ).toBe(RAZORPAY_ALREADY_REFUNDED_ERROR);
  });

  test('selects unused original razorpay line and computes refund amount', () => {
    const selected = selectRazorpayRefundOriginalLine(
      [
        { transactionId: 't1', paymentProvider: 'razorpay', amount: 100 },
        { transactionId: 't2', paymentProvider: 'razorpay', amount: 50 },
      ],
      ['t1'],
    );
    expect(selected?.transactionId).toBe('t2');
    expect(computeRazorpayRefundLineAmount(200, 50)).toBe(-50);
    expect(computeRazorpayRefundLineAmount(30, 50)).toBe(-30);
  });

  test('blocks new refund line when conditions are not met', () => {
    expect(
      shouldBlockNewRazorpayRefundLine({ hasRefundedOrder: false, currentDue: -1, hasAvailableOriginalLine: true }),
    ).toBe(true);
    expect(
      shouldBlockNewRazorpayRefundLine({ hasRefundedOrder: true, currentDue: 0, hasAvailableOriginalLine: true }),
    ).toBe(true);
    expect(
      shouldBlockNewRazorpayRefundLine({ hasRefundedOrder: true, currentDue: -1, hasAvailableOriginalLine: false }),
    ).toBe(true);
    expect(
      shouldBlockNewRazorpayRefundLine({ hasRefundedOrder: true, currentDue: -1, hasAvailableOriginalLine: true }),
    ).toBe(false);
    expect(RAZORPAY_ADD_LINE_BLOCKED_MESSAGE).toContain('not allowed');
  });

  test('auto refund plan copies all lines when totals match, else fills razorpay then others', () => {
    const lines = [
      { paymentMethodId: 1, paymentProvider: 'razorpay', amount: 70 },
      { paymentMethodId: 2, paymentProvider: 'cash', amount: 30 },
    ];
    expect(planRazorpayAutoRefundLines({ refundedTotal: 100, currentTotalDue: -100, refundedPaymentLines: lines })).toEqual([
      { paymentMethodId: 1, amount: -70 },
      { paymentMethodId: 2, amount: -30 },
    ]);

    expect(planRazorpayAutoRefundLines({ refundedTotal: 100, currentTotalDue: -50, refundedPaymentLines: lines })).toEqual([
      { paymentMethodId: 1, amount: -50 },
    ]);

    expect(planRazorpayAutoRefundLines({ refundedTotal: 100, currentTotalDue: -90, refundedPaymentLines: lines })).toEqual([
      { paymentMethodId: 1, amount: -70 },
      { paymentMethodId: 2, amount: -20 },
    ]);
  });
});

describe('reference and time helpers (payment_razorpay.js)', () => {
  test('reference hash input and sha1 match Odoo composition', () => {
    const input = {
      configId: 1,
      orderUuid: 'abc',
      paymentMethodId: 2,
      currencyName: 'INR',
      amount: 10,
      sequenceNumber: 1,
    };
    const hashInput = buildRazorpayReferenceHashInput(input);
    expect(hashInput).toBe('1/abc/2/INR/10/1');
    const hash = hashRazorpayReference(hashInput);
    expect(hash).toBe(buildRazorpayReferenceId(input));
    expect(hash).toHaveLength(40);
    expect(hash).toMatch(/^[0-9a-f]+$/);
  });

  test('reference mismatch and negative amount guards', () => {
    expect(isRazorpayReferenceMatch('a', 'a')).toBe(true);
    expect(isRazorpayReferenceMatch('a', 'b')).toBe(false);
    expect(isRazorpayReferenceMatch(undefined, undefined)).toBe(true);
    expect(RAZORPAY_REFERENCE_MISMATCH_ERROR).toBe('Reference number mismatched');

    expect(canProcessRazorpayPayment(-1, false)).toBe(false);
    expect(canProcessRazorpayPayment(-1, true)).toBe(true);
    expect(canProcessRazorpayPayment(1, false)).toBe(true);
    expect(RAZORPAY_NEGATIVE_AMOUNT_ERROR).toContain('negative amount');
  });

  test('GMT+5:30 offset conversion and timeouts', () => {
    expect(RAZORPAY_GMT55_OFFSET_MS).toBe(19_800_000);
    expect(razorpayCreatedTimeToUtcMs(19_800_000)).toBe(0);
    expect(formatRazorpayUtcIso(19_800_000)).toBe('1970-01-01T00:00:00.000Z');
    expect(RAZORPAY_POLL_TIMEOUT_MS).toBe(10_000);
    expect(RAZORPAY_INACTIVITY_TIMEOUT_MS).toBe(90_000);
    expect(RAZORPAY_QUEUE_MESSAGE).toContain('queued');
  });
});
