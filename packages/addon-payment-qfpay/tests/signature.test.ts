import { describe, expect, test } from 'bun:test';

import { calculateSignature, signingString } from '@odoo/addon-payment-qfpay';

// Odoo 20 payment_qfpay tests/common.py sets qfpay_app_key = 'mock-app-key'.
const WEBHOOK_RAW_BODY =
  '{"out_trade_no": "Test Transaction", "txamt": "111111", "txcurrcd": "HKD", ' +
  '"pay_type": "802801", "syssn": "20261113000200020000000001", "respcd": "0000", ' +
  '"notify_type": "payment"}';

describe('_qfpay_calculate_signature (payment_provider.py:57-78)', () => {
  test('outgoing data (test_payment_provider.py:11-19)', () => {
    expect(
      calculateSignature(
        {
          out_trade_no: 'Test Transaction',
          txamt: '111111',
          txcurrcd: 'HKD',
          goods_name: '',
        },
        'mock-app-key',
      ),
    ).toBe('B8414E0AE7D243FF303D198BAE218195');
  });

  test('webhook raw body (test_payment_provider.py:21-26)', () => {
    expect(calculateSignature(WEBHOOK_RAW_BODY, 'mock-app-key', true)).toBe(
      '5ED34AB65B1BD6B38F0C5E585C003F08',
    );
  });

  test('parameters are sorted and empty values dropped', () => {
    expect(signingString({ b: '2', a: '1', empty: '', missing: null, zero: 0 })).toBe(
      'a=1&b=2&zero=0',
    );
  });

  test('booleans stringify like Python str()', () => {
    expect(signingString({ flag: true, off: false })).toBe('flag=True&off=False');
  });

  test('a webhook signature is computed from the raw body only', () => {
    expect(() => calculateSignature({ a: '1' }, 'mock-app-key', true)).toThrow();
  });

  test('the raw body may be bytes', () => {
    const bytes = new TextEncoder().encode(WEBHOOK_RAW_BODY);
    expect(calculateSignature(bytes, 'mock-app-key', true)).toBe(
      '5ED34AB65B1BD6B38F0C5E585C003F08',
    );
  });
});
