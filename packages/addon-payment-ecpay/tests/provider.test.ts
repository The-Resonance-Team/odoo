import { describe, expect, test } from 'bun:test';

import {
  ECPAY_PRODUCTION_API_URL,
  ECPAY_PROVIDER_CODE,
  ECPAY_STAGE_API_URL,
  getEcpayApiUrl,
  getEcpayDefaultPaymentMethodCodes,
} from '../index';

// Odoo 20 source: addons/payment_ecpay/models/payment_provider.py.

describe('ECPay provider (payment_provider.py)', () => {
  test('provider code and default payment methods', () => {
    expect(ECPAY_PROVIDER_CODE).toBe('ecpay');
    expect(getEcpayDefaultPaymentMethodCodes()).toEqual(['card']);
  });

  test('_ecpay_get_api_url returns stage URL when not live', () => {
    expect(getEcpayApiUrl(false)).toBe(ECPAY_STAGE_API_URL);
    expect(getEcpayApiUrl(false)).toBe('https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5');
  });

  test('_ecpay_get_api_url returns production URL when live', () => {
    expect(getEcpayApiUrl(true)).toBe(ECPAY_PRODUCTION_API_URL);
    expect(getEcpayApiUrl(true)).toBe('https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5');
  });
});
