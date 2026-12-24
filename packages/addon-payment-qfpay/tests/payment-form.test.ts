import { describe, expect, test } from 'bun:test';

import {
  paymentErrorMessage,
  prepareInlineFormFlow,
  walletDialogProps,
} from '@odoo/addon-payment-qfpay';

const processingValues = {
  sdk_url: 'https://cdn-int.qfapi.com/qfpay_element/qfpay.js',
  sdk_env: 'qa',
  sdk_region: 'qa',
  picker_payment_type: 'VisaMasterCardPayment',
  payment_intent: 'mock-payment-intent-token',
  out_trade_no: 'Test Transaction',
  txamt: '111111',
  txcurrcd: 'HKD',
  return_url: 'http://localhost:8069/payment/qfpay/return?out_trade_no=Test+Transaction',
};

describe('_prepareInlineForm (payment_form.js)', () => {
  test('QFPay uses the direct flow', () => {
    expect(prepareInlineFormFlow('qfpay')).toBe('direct');
  });

  test('another provider delegates to super()', () => {
    expect(prepareInlineFormFlow('stripe')).toBeNull();
  });
});

describe('_processDirectFlow (payment_form.js)', () => {
  test('processing values become dialog props', () => {
    expect(walletDialogProps(processingValues)).toEqual({
      sdkUrl: 'https://cdn-int.qfapi.com/qfpay_element/qfpay.js',
      sdkEnv: 'qa',
      sdkRegion: 'qa',
      pickerPaymentType: 'VisaMasterCardPayment',
      paymentIntent: 'mock-payment-intent-token',
      outTradeNo: 'Test Transaction',
      txamt: '111111',
      txcurrcd: 'HKD',
      returnUrl: 'http://localhost:8069/payment/qfpay/return?out_trade_no=Test+Transaction',
    });
  });

  test('an error message is displayed as-is', () => {
    expect(paymentErrorMessage(new Error('declined'))).toBe('declined');
    expect(paymentErrorMessage({ message: 'declined' })).toBe('declined');
  });

  test('an unknown error gets the generic message', () => {
    expect(paymentErrorMessage(null)).toBe('An unexpected error occurred during payment.');
    expect(paymentErrorMessage({})).toBe('An unexpected error occurred during payment.');
  });
});
