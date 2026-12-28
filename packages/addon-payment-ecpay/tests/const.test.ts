import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  LANGUAGE_CODES_MAPPING,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_METHODS_RESPONSE_MAPPING,
  PAYMENT_RETURN_ROUTE,
  SUCCESS_CODE_MAPPING,
  WEBHOOK_ROUTE,
} from '../index';

// Odoo 20 source: addons/payment_ecpay/const.py.

describe('ECPay constants (const.py)', () => {
  test('card is the only default payment method', () => {
    expect(DEFAULT_PAYMENT_METHOD_CODES).toEqual(['card']);
  });

  test('payment method mapping transcribes every Odoo entry', () => {
    expect(PAYMENT_METHODS_MAPPING).toEqual({
      card: ['Credit'],
      bank_transfer: ['ATM'],
      wechat_pay: ['WechatPay'],
      apple_pay: ['ApplePay'],
      google_pay: ['GooglePay'],
      cvs: ['CVS', 'BARCODE'],
      jkopay: ['JKOPAY'],
      twqr: ['TWQR'],
    });
  });

  test('response mapping transcribes every Odoo entry', () => {
    expect(PAYMENT_METHODS_RESPONSE_MAPPING.Credit_CreditCard).toBe('card');
    expect(PAYMENT_METHODS_RESPONSE_MAPPING.DigitalPayment_IPASS).toBe('jkopay');
    expect(PAYMENT_METHODS_RESPONSE_MAPPING.TWQR_OPAY).toBe('twqr');
    expect(PAYMENT_METHODS_RESPONSE_MAPPING.BARCODE_BARCODE).toBe('cvs');
    expect(Object.keys(PAYMENT_METHODS_RESPONSE_MAPPING)).toHaveLength(30);
  });

  test('success code mapping and routes', () => {
    expect(SUCCESS_CODE_MAPPING).toEqual({ done: ['1'] });
    expect(PAYMENT_RETURN_ROUTE).toBe('/payment/ecpay/return');
    expect(WEBHOOK_ROUTE).toBe('/payment/ecpay/webhook');
  });

  test('language codes mapping', () => {
    expect(LANGUAGE_CODES_MAPPING).toEqual({ en_US: 'ENG', zh_CN: 'CHI' });
  });
});
