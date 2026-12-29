import { describe, expect, test } from 'bun:test';

import {
  API_URLS,
  CURRENCY_MAPPING,
  DEFAULT_PAYMENT_METHOD_CODES,
  LANGUAGE_CODES_MAPPING,
  PAYMENT_METHODS_MAPPING,
  SIGNATURE_KEYS,
  SUCCESS_CODE_MAPPING,
} from '@odoo/addon-payment-asiapay';

describe('payment_asiapay/const.py', () => {
  test('the API URLs per environment', () => {
    expect(Object.keys(API_URLS.production).sort()).toEqual([
      'bimopay',
      'paydollar',
      'pesopay',
      'siampay',
    ]);
    expect(Object.keys(API_URLS.test).sort()).toEqual(['paydollar', 'pesopay', 'siampay']);
  });

  test('the currency mapping has all 22 entries', () => {
    expect(Object.keys(CURRENCY_MAPPING)).toHaveLength(22);
    expect(CURRENCY_MAPPING.EUR).toBe('978');
    expect(CURRENCY_MAPPING.USD).toBe('840');
    expect(CURRENCY_MAPPING.VND).toBe('704');
    expect(CURRENCY_MAPPING.HKD).toBe('344');
  });

  test('the language mapping has all 11 entries', () => {
    expect(Object.keys(LANGUAGE_CODES_MAPPING)).toHaveLength(11);
    expect(LANGUAGE_CODES_MAPPING.zh_CN).toBe('X');
    expect(LANGUAGE_CODES_MAPPING.vi_VN).toBe('S');
  });

  test('the default payment method is card', () => {
    expect(DEFAULT_PAYMENT_METHOD_CODES).toEqual(['card']);
  });

  test('the payment method mapping keeps the duplicated AsiaPay codes', () => {
    const specificCodes = Object.values(PAYMENT_METHODS_MAPPING);
    expect(specificCodes.filter((code) => code === 'PayMaya')).toHaveLength(2);
    expect(specificCodes.filter((code) => code === 'ZIPPAY')).toHaveLength(2);
    expect(specificCodes.filter((code) => code === 'TMB')).toHaveLength(2);
    expect(PAYMENT_METHODS_MAPPING.card).toBe('CC');
    expect(PAYMENT_METHODS_MAPPING.unionpay).toBe('CHINAPAY');
  });

  test('the signature keys are ordered', () => {
    expect(SIGNATURE_KEYS.outgoing).toEqual([
      'merchantId',
      'orderRef',
      'currCode',
      'amount',
      'payType',
    ]);
    expect(SIGNATURE_KEYS.incoming).toEqual([
      'src',
      'prc',
      'successcode',
      'Ref',
      'PayRef',
      'Cur',
      'Amt',
      'payerAuth',
    ]);
  });

  test('the success code mapping', () => {
    expect(SUCCESS_CODE_MAPPING.done).toEqual(['0']);
    expect(SUCCESS_CODE_MAPPING.error).toEqual(['1']);
  });
});
