import { describe, expect, test } from 'bun:test';

import { SIGNATURE_KEYS, calculateSignature, verifySignature } from '@odoo/addon-payment-nuvei';

import {
  AMOUNT,
  MERCHANT_IDENTIFIER,
  PAYMENT_DATA,
  PAYMENT_DATA_SIGNATURE,
  REFERENCE,
  SECRET_KEY,
  SITE_IDENTIFIER,
} from './fixtures';

// Vectors from addons/payment_nuvei/tests/test_payment_provider.py and
// test_processing_flows.py (Odoo 20 @ 67611077d3ee).
describe('_nuvei_calculate_signature (payment_provider.py:63-77)', () => {
  test('outgoing signature matches test_signature_calculation_for_outgoing_data', () => {
    const signature = calculateSignature(
      {
        encoding: 'UTF-8',
        item_amount_1: AMOUNT,
        item_name_1: REFERENCE,
        item_quantity_1: 1,
        productId: REFERENCE,
        merchant_id: MERCHANT_IDENTIFIER,
        merchant_site_id: SITE_IDENTIFIER,
        payment_method_mode: 'filter',
        payment_method: 'unknown',
        total_amount: AMOUNT,
        version: '4.0.0',
      },
      SECRET_KEY,
      false,
    );
    expect(signature).toBe('414cd27426090aaea54e29396bc021cc5d965bd3dddd06be853e4554e985386f');
  });

  test('incoming signature matches test_signature_calculation_for_incoming_data', () => {
    expect(calculateSignature(PAYMENT_DATA, SECRET_KEY, true)).toBe(PAYMENT_DATA_SIGNATURE);
  });

  test('incoming signs only SIGNATURE_KEYS, in const order', () => {
    expect(SIGNATURE_KEYS).toEqual([
      'totalAmount',
      'currency',
      'responseTimeStamp',
      'PPP_TransactionID',
      'Status',
      'productId',
    ]);
    const noisy = { ...PAYMENT_DATA, advanceResponseChecksum: 'ignored', noise: 'ignored' };
    expect(calculateSignature(noisy, SECRET_KEY, true)).toBe(PAYMENT_DATA_SIGNATURE);
  });

  test('missing incoming keys sign as the empty string', () => {
    expect(calculateSignature({ totalAmount: '1.00' }, 'key', true)).toBe(
      calculateSignature(
        {
          totalAmount: '1.00',
          currency: '',
          responseTimeStamp: '',
          PPP_TransactionID: '',
          Status: '',
          productId: '',
        },
        'key',
        true,
      ),
    );
  });

  test('None signs as Python "None", not an empty string', () => {
    expect(calculateSignature({ currency: null }, 'key', true)).toBe(
      calculateSignature({ currency: 'None' }, 'key', true),
    );
  });

  test('outgoing signs every key in insertion order', () => {
    expect(calculateSignature({ a: '1', b: '2' }, 'key', false)).toBe(
      calculateSignature({ joined: '12' }, 'key', false),
    );
    expect(calculateSignature({ b: '2', a: '1' }, 'key', false)).not.toBe(
      calculateSignature({ a: '1', b: '2' }, 'key', false),
    );
  });
});

describe('payment.utils.verify_signature (payment/utils.py:248-263)', () => {
  test('a matching signature is accepted', () => {
    expect(verifySignature(PAYMENT_DATA_SIGNATURE, PAYMENT_DATA_SIGNATURE)).toBeNull();
  });

  test('a missing signature fails before the comparison', () => {
    expect(verifySignature(null, PAYMENT_DATA_SIGNATURE)).toBe('missing-signature');
    expect(verifySignature('', PAYMENT_DATA_SIGNATURE)).toBe('missing-signature');
  });

  test('a mismatching signature is invalid', () => {
    expect(verifySignature('0'.repeat(64), PAYMENT_DATA_SIGNATURE)).toBe('invalid-signature');
  });
});
