import { describe, expect, test } from 'bun:test';

import {
  PAYMENT_STATUS_REDIRECT,
  WEBHOOK_ACK,
  shouldProcessReturnNotification,
  shouldProcessWebhookNotification,
  verifyEcpayNotificationSignature,
} from '../index';

// Odoo 20 source: addons/payment_ecpay/controllers/main.py and tests/test_processing_flows.py.

const credentials = { hashKey: 'mock-hash-key', hashIv: 'mock-hash-iv' };

const paymentResultData = {
  MerchantID: 'mock-merchant-id',
  MerchantTradeNo: 'Test Transaction',
  PaymentDate: '2026/03/25 11:39:08',
  PaymentType: 'DigitalPayment_IPASS',
  PaymentTypeChargeFee: '0',
  RtnCode: '1',
  RtnMsg: 'Succeeded',
  SimulatePaid: '0',
  TradeAmt: 1111,
  TradeDate: '2026/03/25 11:39:03',
  TradeNo: '2603251139038665',
};

// Golden signature from the Odoo test (common.py).
const validSignature = 'FDA651CFEC09D25FC20B176675FA45722926F249EA663E716069C9A4B9138495';

describe('return route decision (main.py)', () => {
  test('processes only POST requests with data', () => {
    expect(shouldProcessReturnNotification({ method: 'POST', hasData: true })).toBe(true);
    expect(shouldProcessReturnNotification({ method: 'GET', hasData: true })).toBe(false);
    expect(shouldProcessReturnNotification({ method: 'POST', hasData: false })).toBe(false);
  });

  test('redirect target is /payment/status', () => {
    expect(PAYMENT_STATUS_REDIRECT).toBe('/payment/status');
  });
});

describe('webhook decision (main.py)', () => {
  test('processes when data is present and SimulatePaid is "0"', () => {
    expect(shouldProcessWebhookNotification(paymentResultData)).toBe(true);
  });

  test('skips simulation notifications (SimulatePaid != "0")', () => {
    expect(shouldProcessWebhookNotification({ ...paymentResultData, SimulatePaid: '1' })).toBe(
      false,
    );
  });

  test('skips when SimulatePaid is missing or data is empty', () => {
    const { SimulatePaid: _omit, ...without } = paymentResultData;
    expect(shouldProcessWebhookNotification(without)).toBe(false);
    expect(shouldProcessWebhookNotification({})).toBe(false);
  });

  test('acknowledgement body is 1|OK', () => {
    expect(WEBHOOK_ACK).toBe('1|OK');
  });
});

describe('verifyEcpayNotificationSignature (main.py)', () => {
  test('accepts a valid CheckMacValue (Odoo golden vector)', () => {
    const ok = verifyEcpayNotificationSignature({
      paymentData: { ...paymentResultData, CheckMacValue: validSignature },
      ...credentials,
    });
    expect(ok).toBe(true);
  });

  test('rejects a tampered signature', () => {
    const ok = verifyEcpayNotificationSignature({
      paymentData: { ...paymentResultData, CheckMacValue: 'BAD' },
      ...credentials,
    });
    expect(ok).toBe(false);
  });

  test('rejects when CheckMacValue is missing', () => {
    const ok = verifyEcpayNotificationSignature({
      paymentData: paymentResultData,
      ...credentials,
    });
    expect(ok).toBe(false);
  });

  test('does not mutate the input', () => {
    const data = { ...paymentResultData, CheckMacValue: validSignature };
    verifyEcpayNotificationSignature({ paymentData: data, ...credentials });
    expect(data.CheckMacValue).toBe(validSignature);
  });
});
