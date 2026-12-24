import { describe, expect, test } from 'bun:test';

import {
  API_ENDPOINT_VERSIONS,
  CURRENCY_DECIMALS,
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHODS_MAPPING,
  RESULT_CODES_MAPPING,
  getResultState,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_adyen/const.py:6-66.

describe('Adyen constants', () => {
  test('API endpoint versions match Odoo 20', () => {
    expect(API_ENDPOINT_VERSIONS).toEqual({
      '/disable': 68,
      '/paymentMethods': 71,
      '/payments': 71,
      '/payments/details': 71,
      '/payments/{}/cancels': 71,
      '/payments/{}/captures': 71,
      '/payments/{}/refunds': 71,
    });
  });

  test('only Adyen currency deviations are listed', () => {
    expect(CURRENCY_DECIMALS).toEqual({ CLP: 2, CVE: 0, IDR: 0, ISK: 2 });
  });

  test('card is the default payment method', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES]).toEqual(['card']);
  });

  test('payment method codes map to Adyen codes', () => {
    expect(Object.keys(PAYMENT_METHODS_MAPPING)).toHaveLength(26);
    expect(PAYMENT_METHODS_MAPPING.mastercard).toBe('mc');
    expect(PAYMENT_METHODS_MAPPING.bancontact_card).toBe('bcmc');
    expect(PAYMENT_METHODS_MAPPING.bancontact).toBe('bcmc_mobile');
    expect(PAYMENT_METHODS_MAPPING.sepa_direct_debit).toBe('sepadirectdebit');
    expect(PAYMENT_METHODS_MAPPING.wechat_pay).toBe('wechatpayQR');
  });

  test('result codes map to Odoo transaction states', () => {
    expect(getResultState('Authorised')).toBe('done');
    expect(getResultState('Pending')).toBe('pending');
    expect(getResultState('RedirectShopper')).toBe('pending');
    expect(getResultState('Cancelled')).toBe('cancel');
    expect(getResultState('Error')).toBe('error');
    expect(getResultState('Refused')).toBe('refused');
    expect(getResultState('NotAResultCode')).toBeNull();
  });

  test('every listed result code is classified exactly once', () => {
    const codes = Object.values(RESULT_CODES_MAPPING).flat();
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(getResultState(code)).not.toBeNull();
  });
});
