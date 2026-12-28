import { describe, expect, test } from 'bun:test';

import { computeEcpayCheckMacValue, quotePlus } from '../index';

// Odoo 20 source: addons/payment_ecpay/models/payment_provider.py:40-75
// and addons/payment_ecpay/tests/common.py / test_processing_flows.py.

const credentials = { hashKey: 'mock-hash-key', hashIv: 'mock-hash-iv' };

// The exact Odoo test vector (common.py + test_compute_signature_returns_correct_signature).
const odooPaymentResultData = {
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

describe('quotePlus (urllib.parse.quote_plus compatible)', () => {
  test('encodes spaces as + and preserves safe characters', () => {
    expect(quotePlus('a b', '')).toBe('a+b');
    expect(quotePlus('HashKey=mock-hash-key&', '-_.!*()')).toBe('HashKey%3Dmock-hash-key%26');
  });

  test('leaves unreserved and safe chars unencoded', () => {
    expect(quotePlus('-_.!*()~AZaz09', '-_.!*()')).toBe('-_.!*()~AZaz09');
  });

  test('percent-encodes UTF-8 bytes', () => {
    expect(quotePlus('é', '')).toBe('%C3%A9');
  });
});

describe('computeEcpayCheckMacValue (payment_provider.py)', () => {
  test('matches the Odoo golden signature vector', () => {
    expect(computeEcpayCheckMacValue(odooPaymentResultData, credentials)).toBe(
      'FDA651CFEC09D25FC20B176675FA45722926F249EA663E716069C9A4B9138495',
    );
  });

  test('sorts keys case-insensitively and stringifies values', () => {
    // Same data, keys in a different insertion order -> same signature.
    const reordered = {
      TradeNo: '2603251139038665',
      TradeDate: '2026/03/25 11:39:03',
      TradeAmt: 1111,
      SimulatePaid: '0',
      RtnMsg: 'Succeeded',
      RtnCode: '1',
      PaymentTypeChargeFee: '0',
      PaymentType: 'DigitalPayment_IPASS',
      PaymentDate: '2026/03/25 11:39:08',
      MerchantTradeNo: 'Test Transaction',
      MerchantID: 'mock-merchant-id',
    };
    expect(computeEcpayCheckMacValue(reordered, credentials)).toBe(
      'FDA651CFEC09D25FC20B176675FA45722926F249EA663E716069C9A4B9138495',
    );
  });

  test('does not mutate the input', () => {
    const data = { b: '2', a: '1' };
    computeEcpayCheckMacValue(data, credentials);
    expect(Object.keys(data)).toEqual(['b', 'a']);
  });
});
