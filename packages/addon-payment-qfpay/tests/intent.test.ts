import { describe, expect, test } from 'bun:test';

import {
  buildPaymentIntentPayload,
  buildProcessingValues,
  buildReturnUrl,
  PAYMENT_METHODS_MAPPING,
  processPaymentIntentError,
  paymentTypeCode,
  SDK_CONFIG,
  sdkConfig,
  sdkPickerType,
} from '@odoo/addon-payment-qfpay';

const BASE_URL = 'http://localhost:8069';

describe('_get_specific_processing_values (payment_transaction.py:60-108)', () => {
  test('no item missing from processing values (test_payment_transaction.py:34-57)', () => {
    const returnUrl = buildReturnUrl(BASE_URL, 'Test Transaction');
    expect(returnUrl).toBe(
      'http://localhost:8069/payment/qfpay/return?out_trade_no=Test+Transaction',
    );
    expect(
      buildProcessingValues({
        isLive: false,
        paymentMethodCode: 'card',
        paymentIntent: 'mock-payment-intent-token',
        reference: 'Test Transaction',
        txamt: '111111',
        currencyName: 'HKD',
        returnUrl,
      }),
    ).toEqual({
      ...SDK_CONFIG.test,
      picker_payment_type: 'VisaMasterCardPayment',
      payment_intent: 'mock-payment-intent-token',
      out_trade_no: 'Test Transaction',
      txamt: '111111',
      txcurrcd: 'HKD',
      return_url: 'http://localhost:8069/payment/qfpay/return?out_trade_no=Test+Transaction',
    });
  });

  test('the payment intent payload', () => {
    expect(
      buildPaymentIntentPayload({
        amountMinor: '111111',
        currencyName: 'HKD',
        paymentMethodCode: 'card',
        reference: 'Test Transaction',
        baseUrl: BASE_URL,
      }),
    ).toEqual({
      txamt: '111111',
      txcurrcd: 'HKD',
      pay_type: '802801',
      out_trade_no: 'Test Transaction',
      return_url: 'http://localhost:8069/payment/qfpay/return?out_trade_no=Test+Transaction',
      failed_url: 'http://localhost:8069/payment/qfpay/return?out_trade_no=Test+Transaction',
      notify_url: 'http://localhost:8069/payment/qfpay/webhook',
    });
  });

  test('live and test SDK configuration', () => {
    expect(sdkConfig(true)).toEqual(SDK_CONFIG.live);
    expect(sdkConfig(false)).toEqual(SDK_CONFIG.test);
  });

  test('every mapped payment method has a pay type and a picker type', () => {
    const complete = Object.keys(PAYMENT_METHODS_MAPPING).every(
      (code) => paymentTypeCode(code).length > 0 && sdkPickerType(code).length > 0,
    );
    expect(complete).toBe(true);
  });

  test('unknown payment methods raise like the Python KeyError', () => {
    expect(() => paymentTypeCode('unknown')).toThrow();
    expect(() => sdkPickerType('unknown')).toThrow();
  });

  test('a failed payment intent yields the error and no values', () => {
    expect(processPaymentIntentError(new Error('Invalid app code'))).toEqual({
      values: {},
      errorMessage: 'Invalid app code',
    });
  });
});
