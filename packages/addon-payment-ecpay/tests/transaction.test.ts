import { describe, expect, test } from 'bun:test';

import {
  allMappedEcpayPaymentMethodCodes,
  buildEcpayRenderingValues,
  computeEcpayReference,
  computeIgnoredPaymentMethods,
  extractEcpayAmountData,
  extractEcpayReference,
  formatEcpayTradeDate,
  planEcpayTransactionUpdate,
} from '../index';

// Odoo 20 source: addons/payment_ecpay/models/payment_transaction.py and tests.

describe('computeEcpayReference (payment_transaction.py)', () => {
  test('uses only alphanumeric chars and is at most 20 chars', () => {
    const reference = computeEcpayReference({
      now: new Date('2026-03-25T11:39:03Z'),
      existingReferences: [],
    });
    expect(reference).toMatch(/^[a-zA-Z0-9]+$/);
    expect(reference.length <= 20).toBe(true);
  });

  test('is deterministic for a fixed clock and no conflicts', () => {
    const now = new Date('2026-03-25T11:39:03Z');
    const reference = computeEcpayReference({ now, existingReferences: [] });
    // singularize_reference_prefix(separator="", max_length=20) => "tx" + 14-digit UTC timestamp
    expect(reference).toBe('tx20260325113903');
  });

  test('disambiguates when the prefix already exists', () => {
    const now = new Date('2026-03-25T11:39:03Z');
    const reference = computeEcpayReference({
      now,
      existingReferences: ['tx20260325113903'],
    });
    expect(reference).toBe('tx202603251139031');
    expect(reference).toMatch(/^[a-zA-Z0-9]+$/);
  });
});

describe('computeIgnoredPaymentMethods (payment_transaction.py)', () => {
  test('excludes the selected method codes and is deterministic', () => {
    expect(computeIgnoredPaymentMethods('card')).toBe(
      'ATM#ApplePay#BARCODE#CVS#GooglePay#JKOPAY#TWQR#WechatPay',
    );
  });

  test('returns all codes when the method is unknown', () => {
    const all = allMappedEcpayPaymentMethodCodes();
    const ignored = computeIgnoredPaymentMethods('unknown').split('#');
    expect(ignored).toEqual([...all].sort());
  });
});

describe('formatEcpayTradeDate (payment_transaction.py)', () => {
  test('formats a UTC date in Asia/Taipei (UTC+8)', () => {
    // 03:39:03 UTC => 11:39:03 Taipei
    expect(formatEcpayTradeDate(new Date('2026-03-25T03:39:03Z'))).toBe('2026/03/25 11:39:03');
  });
});

describe('buildEcpayRenderingValues (payment_transaction.py)', () => {
  const baseInput = {
    apiUrl: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
    merchantId: 'mock-merchant-id',
    hashKey: 'mock-hash-key',
    hashIv: 'mock-hash-iv',
    reference: 'tx20260325113903',
    amount: 1111.0,
    createDateUtc: new Date('2026-03-25T03:39:03Z'),
    paymentMethodCode: 'card',
    baseUrl: 'http://127.0.0.1:8069',
    language: 'en_US',
  };

  test('builds the full redirect form values (card, en_US)', () => {
    const values = buildEcpayRenderingValues(baseInput);
    expect(values.api_url).toBe('https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5');
    expect(values.url_params).toMatchObject({
      MerchantID: 'mock-merchant-id',
      MerchantTradeNo: 'tx20260325113903',
      MerchantTradeDate: '2026/03/25 11:39:03',
      PaymentType: 'aio',
      TotalAmount: 1111,
      TradeDesc: 'ECPay from Odoo',
      ItemName: 'tx20260325113903',
      ReturnURL: 'http://127.0.0.1:8069/payment/ecpay/webhook',
      ChoosePayment: 'ALL',
      EncryptType: '1',
      ClientBackURL: 'http://127.0.0.1:8069/payment/ecpay/return',
      OrderResultURL: 'http://127.0.0.1:8069/payment/ecpay/return',
      IgnorePayment: 'ATM#ApplePay#BARCODE#CVS#GooglePay#JKOPAY#TWQR#WechatPay',
      Language: 'ENG',
    });
    expect(typeof values.url_params.CheckMacValue).toBe('string');
    expect(values.url_params.CheckMacValue as string).toMatch(/^[A-F0-9]{64}$/);
  });

  test('includes language for simplified Chinese (zh_CN -> CHI)', () => {
    const values = buildEcpayRenderingValues({ ...baseInput, language: 'zh_CN' });
    expect(values.url_params.Language).toBe('CHI');
  });

  test('omits language for traditional Chinese (zh_TW falls back to ECPay default)', () => {
    const values = buildEcpayRenderingValues({ ...baseInput, language: 'zh_TW' });
    expect('Language' in values.url_params).toBe(false);
  });

  test('truncates the amount to an integer like Odoo int()', () => {
    const values = buildEcpayRenderingValues({ ...baseInput, amount: 1111.99 });
    expect(values.url_params.TotalAmount).toBe(1111);
  });
});

describe('extractEcpayReference (payment_transaction.py)', () => {
  test('returns MerchantTradeNo', () => {
    expect(extractEcpayReference({ MerchantTradeNo: 'tx123' })).toBe('tx123');
  });

  test('returns null when missing', () => {
    expect(extractEcpayReference({})).toBeNull();
  });
});

describe('extractEcpayAmountData (payment_transaction.py)', () => {
  test('returns amount and the transaction currency code', () => {
    expect(extractEcpayAmountData({ TradeAmt: 1111 }, 'TWD')).toEqual({
      amount: 1111,
      currencyCode: 'TWD',
    });
  });
});

describe('planEcpayTransactionUpdate (payment_transaction.py)', () => {
  test('marks done on successful return code', () => {
    const plan = planEcpayTransactionUpdate({
      TradeNo: '2603251139038665',
      PaymentType: 'DigitalPayment_IPASS',
      RtnCode: '1',
      RtnMsg: 'Succeeded',
    });
    expect(plan).toEqual({
      providerReference: '2603251139038665',
      paymentMethodCode: 'jkopay',
      state: 'done',
      errorMessage: null,
    });
  });

  test('sets provider reference and maps payment method', () => {
    const plan = planEcpayTransactionUpdate({
      TradeNo: 'T1',
      PaymentType: 'CVS_CVS',
      RtnCode: '1',
      RtnMsg: 'ok',
    });
    expect(plan.providerReference).toBe('T1');
    expect(plan.paymentMethodCode).toBe('cvs');
  });

  test('returns error when return code is missing', () => {
    const plan = planEcpayTransactionUpdate({ TradeNo: 'T1', RtnMsg: 'x' });
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe('Received data with missing return code.');
  });

  test('returns error with return code and message on failure', () => {
    const plan = planEcpayTransactionUpdate({
      TradeNo: 'T1',
      PaymentType: 'Credit_CreditCard',
      RtnCode: '10100058',
      RtnMsg: 'Payment failed',
    });
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe(
      'An error occurred (return code 10100058; return message Payment failed).',
    );
    expect(plan.paymentMethodCode).toBe('card');
  });
});
