import { describe, expect, test } from 'bun:test';

import { refundTransactionValues, searchByReferencePlan } from '@odoo/addon-payment-razorpay';

const reference = 'Test Transaction';

// payment_transaction.py:299-361 and the addon's transaction tests.
describe('_search_by_reference', () => {
  test('another provider delegates', () => {
    expect(
      searchByReferencePlan({ providerCode: 'stripe', paymentData: { description: 'x' } }),
    ).toEqual({ kind: 'delegate' });
  });

  test('a payment is searched by its description', () => {
    expect(
      searchByReferencePlan({
        providerCode: 'razorpay',
        paymentData: { entity_type: 'payment', description: reference },
      }),
    ).toEqual({ kind: 'payment', reference });
    expect(
      searchByReferencePlan({
        providerCode: 'razorpay',
        paymentData: { description: '' },
      }),
    ).toEqual({ kind: 'none', reason: 'missingReference' });
  });

  test('a refund is searched by its notes reference, then by the source payment', () => {
    expect(
      searchByReferencePlan({
        providerCode: 'razorpay',
        paymentData: { entity_type: 'refund', notes: { reference } },
      }),
    ).toEqual({ kind: 'refund', reference });
    expect(
      searchByReferencePlan({
        providerCode: 'razorpay',
        paymentData: { entity_type: 'refund', notes: {}, payment_id: 'pay_123' },
      }),
    ).toEqual({ kind: 'refundSource', paymentId: 'pay_123' });
    expect(() =>
      searchByReferencePlan({
        providerCode: 'razorpay',
        paymentData: { entity_type: 'refund', notes: null },
      }),
    ).toThrow();
  });
});

describe('_razorpay_create_refund_tx_from_payment_data', () => {
  test('the child transaction values', () => {
    expect(
      refundTransactionValues({
        paymentData: { id: 'rfd_456', amount: 111111 },
        decimalPlaces: 2,
      }),
    ).toEqual({ amount: 1111.11, isRefund: true, providerReference: 'rfd_456' });
  });

  test('incomplete data is a ValidationError', () => {
    expect(() => refundTransactionValues({ paymentData: {}, decimalPlaces: 2 })).toThrow(
      'Received incomplete refund data.',
    );
    expect(() =>
      refundTransactionValues({ paymentData: { id: 'rfd_456', amount: 0 }, decimalPlaces: 2 }),
    ).toThrow('Received incomplete refund data.');
  });
});
