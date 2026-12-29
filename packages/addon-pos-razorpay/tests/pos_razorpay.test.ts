// Odoo 20 source: odoo-old/addons/pos_razorpay (pinned 67611077d3ee).
import { describe, expect, test } from 'bun:test';

import {
  RAZORPAY_CANCEL_SUCCESS_MESSAGE,
  RAZORPAY_DECODE_ERROR_MESSAGE,
  RAZORPAY_DEFAULT_CANCEL_ERROR,
  RAZORPAY_DEFAULT_PAYMENT_ERROR,
  RAZORPAY_DEFAULT_REFUND_ERROR,
  RAZORPAY_DEFAULT_STATUS_ERROR,
  RAZORPAY_TXN_FAILED_MESSAGE,
  addRazorpayProviderSelection,
  buildRazorpayPaymentRequestBody,
  buildRazorpayRequestParameters,
  checkRazorpayTerminalCurrency,
  getRazorpayBaseUrl,
  getRazorpayEndpointUrl,
  isRazorpayCurrencyAllowed,
  mapRazorpayTransportError,
  normalizeAllowedPaymentMode,
  normalizeRazorpayCancelResponse,
  normalizeRazorpayPaymentResponse,
  normalizeRazorpayRefundResponse,
  normalizeRazorpayStatusResponse,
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
      checkRazorpayTerminalCurrency([{ paymentProvider: 'razorpay', companyCurrencyName: 'USD' }]),
    ).toBe(false);
  });
});

describe('request config (razorpay_pos_request.py)', () => {
  test('endpoint base switches by type and test mode', () => {
    expect(getRazorpayBaseUrl('pay', true)).toBe('https://demo.ezetap.com/api/3.0/p2padapter/');
    expect(getRazorpayBaseUrl('status', false)).toBe('https://www.ezetap.com/api/3.0/p2padapter/');
    expect(getRazorpayBaseUrl('unified/refund', true)).toBe(
      'https://demo.ezetap.com/api/2.0/payment/',
    );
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
      normalizeRazorpayStatusResponse({
        success: true,
        status: 'PENDING',
        messageCode: 'P2P_STATUS_QUEUED',
      }),
    ).toEqual({ status: 'QUEUED' });
    expect(
      normalizeRazorpayStatusResponse({
        success: true,
        status: 'PENDING',
        messageCode: 'P2P_DEVICE_RECEIVED',
      }),
    ).toEqual({ status: 'RECEIVED' });
  });

  test('status default error when response is not recognized', () => {
    expect(normalizeRazorpayStatusResponse({ success: false, errorMessage: 'x' })).toEqual({
      error: 'x',
    });
    expect(
      normalizeRazorpayStatusResponse({ success: true, status: 'PENDING', messageCode: 'OTHER' }),
    ).toEqual({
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
