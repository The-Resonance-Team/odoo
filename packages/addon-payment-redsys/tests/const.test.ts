import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  ERROR_CODE_GROUPS,
  ERROR_CODE_MAPPING,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  genericPaymentMethodCode,
  redsysPaymentMethodCode,
} from '@odoo/addon-payment-redsys';

// Source: addons/payment_redsys/const.py (Odoo 20 @ 67611077d3ee).
describe('const.py', () => {
  test('the default primary methods are bizum and card (const.py:8)', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES].sort()).toEqual(['bizum', 'card']);
  });

  test('the payment method mapping is the Odoo table (const.py:11-19)', () => {
    expect(PAYMENT_METHODS_MAPPING).toEqual({
      bizum: 'z',
      card: 'C',
      visa: '1',
      mastercard: '2',
      amex: '8',
      diners: '6',
      jcb: '9',
    });
  });

  test('error codes are four digits and keep their group message (const.py:23-39)', () => {
    const total = ERROR_CODE_GROUPS.reduce((sum, group) => sum + group.codes.length, 0);
    expect(Object.keys(ERROR_CODE_MAPPING)).toHaveLength(total);
    expect(ERROR_CODE_MAPPING['0102']).toBe('Invalid card details.');
    expect(ERROR_CODE_MAPPING['0110']).toBe('Insufficient funds or limit exceeded.');
    expect(ERROR_CODE_MAPPING['9999']).toBe('Authentication failed.');
    expect(ERROR_CODE_MAPPING['0104']).toBe(
      'Operation not allowed for this card or payment method.',
    );
    expect(ERROR_CODE_MAPPING['0101']).toBe('Transaction declined by the bank.');
    expect(ERROR_CODE_MAPPING['0904']).toBe('Technical error. Please try again later.');
    for (const code of Object.keys(ERROR_CODE_MAPPING)) expect(code).toMatch(/^\d{4}$/);
  });

  test('the status mapping splits done, cancel and error (const.py:43-48)', () => {
    for (const code of ['0000', '0001', '0099', '0400', '0900']) {
      expect(PAYMENT_STATUS_MAPPING.done.has(code)).toBe(true);
    }
    expect(PAYMENT_STATUS_MAPPING.done.has('0100')).toBe(false);
    expect(PAYMENT_STATUS_MAPPING.cancel.has('9915')).toBe(true);
    expect(PAYMENT_STATUS_MAPPING.error.has('0102')).toBe(true);
    expect(PAYMENT_STATUS_MAPPING.error.has('0000')).toBe(false);
  });

  test('redsysPaymentMethodCode maps and falls back to card', () => {
    expect(redsysPaymentMethodCode('bizum')).toBe('z');
    expect(redsysPaymentMethodCode('visa')).toBe('1');
    expect(redsysPaymentMethodCode('card')).toBe('C');
    expect(redsysPaymentMethodCode('unknown')).toBe('C');
    expect(redsysPaymentMethodCode(null)).toBe('C');
    expect(redsysPaymentMethodCode(undefined)).toBe('C');
  });

  test('genericPaymentMethodCode inverts the mapping (payment_provider.py:1269-1271)', () => {
    expect(genericPaymentMethodCode('1')).toBe('visa');
    expect(genericPaymentMethodCode('z')).toBe('bizum');
    expect(genericPaymentMethodCode('C')).toBe('card');
    expect(genericPaymentMethodCode('X')).toBe('X');
    expect(genericPaymentMethodCode(undefined)).toBeUndefined();
    expect(genericPaymentMethodCode(null)).toBeUndefined();
  });
});
