import { describe, expect, test } from 'bun:test';
import { createHash, createHmac } from 'node:crypto';

import {
  RAZORPAY_SELF_ORDER_HMAC_SCOPE,
  consteq,
  odooHmacPayload,
  odooHmacSha256,
  razorpayReferenceId,
  razorpaySignMessage,
  razorpaySignTransaction,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_self_order_razorpay/models/pos_payment_method.py
// (_razorpay_get_reference_id :28-33, _razorpay_sign_transaction :35-42)
// and odoo-old/addons/pos_self_order_razorpay/tests/test_razorpay_payment_status.py

describe('razorpayReferenceId (_razorpay_get_reference_id)', () => {
  test('builds sha1 of "{config_id}/{order.uuid}/{payment_method_id}/{currency_name}/{amount_total}"', () => {
    const input = {
      configId: 7,
      orderUuid: 'abc-123',
      paymentMethodId: 42,
      currencyName: 'INR',
      amountTotal: 100,
    };
    const expected = createHash('sha1').update('7/abc-123/42/INR/100').digest('hex');
    expect(razorpayReferenceId(input)).toBe(expected);
  });

  test('changes when amount changes (replay-after-amount-change guard)', () => {
    const base = {
      configId: 1,
      orderUuid: 'u',
      paymentMethodId: 2,
      currencyName: 'INR',
      amountTotal: 1,
    };
    expect(razorpayReferenceId(base)).not.toBe(razorpayReferenceId({ ...base, amountTotal: 5000 }));
  });

  test('changes when order uuid changes (cross-order replay guard)', () => {
    const base = {
      configId: 1,
      orderUuid: 'cheap-order',
      paymentMethodId: 2,
      currencyName: 'INR',
      amountTotal: 100,
    };
    expect(razorpayReferenceId(base)).not.toBe(
      razorpayReferenceId({ ...base, orderUuid: 'expensive-order' }),
    );
  });
});

describe('odooHmacPayload / razorpaySignTransaction', () => {
  test('payload matches Python repr((scope, message))', () => {
    expect(odooHmacPayload('pos_self_order_razorpay', '1000/abcd')).toBe(
      "('pos_self_order_razorpay', '1000/abcd')",
    );
  });

  test('escapes backslashes and single quotes like Python repr', () => {
    expect(odooHmacPayload("a'b", 'c\\d')).toBe("('a\\'b', 'c\\\\d')");
  });

  test('signs with HMAC-SHA256 over the Odoo payload', () => {
    const secret = 'test-db-secret';
    const scope = RAZORPAY_SELF_ORDER_HMAC_SCOPE;
    const message = razorpaySignMessage('1001', 'deadbeef');
    const expected = createHmac('sha256', Buffer.from(secret, 'utf8'))
      .update(`('${scope}', '${message}')`, 'utf8')
      .digest('hex');
    expect(odooHmacSha256(secret, scope, message)).toBe(expected);
    expect(razorpaySignTransaction(secret, '1001', 'deadbeef')).toBe(expected);
  });

  test('different p2p request ids produce different signatures', () => {
    const secret = 's';
    const ref = 'same-ref';
    expect(razorpaySignTransaction(secret, '1', ref)).not.toBe(
      razorpaySignTransaction(secret, '2', ref),
    );
  });
});

describe('consteq', () => {
  test('returns true for equal strings', () => {
    expect(consteq('abc', 'abc')).toBe(true);
  });

  test('returns false for different strings of same length', () => {
    expect(consteq('abc', 'abd')).toBe(false);
  });

  test('returns false for different lengths', () => {
    expect(consteq('abc', 'ab')).toBe(false);
  });
});
