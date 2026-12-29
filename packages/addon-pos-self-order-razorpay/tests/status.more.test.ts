import { describe, expect, test } from 'bun:test';

import {
  attachRazorpaySignature,
  buildRazorpayKioskPaymentRequest,
  buildRazorpayRegisteredPayment,
  decideRazorpayCancelOutcome,
  prepareRazorpayKioskPayment,
  razorpaySignTransaction,
} from '../index';
import { CONFIG_ID, PAYMENT_METHOD_ID, SECRET, makeOrder } from './helpers';

// Odoo 20 source: odoo-old/addons/pos_self_order_razorpay/controllers/orders.py
// and tests/test_razorpay_payment_status.py (TestRazorpayPaymentStatus)

describe('decideRazorpayCancelOutcome (razorpay_cancel_status)', () => {
  test('sends fail bus when cancel has status', () => {
    const order = makeOrder();
    expect(
      decideRazorpayCancelOutcome({
        order,
        configId: CONFIG_ID,
        paymentData: { order_token: order.accessToken },
        cancelResponseStatus: 'CANCELLED',
      }),
    ).toEqual({ kind: 'cancelled', sendPaymentResult: 'fail' });
  });

  test('no bus when cancel has no status', () => {
    const order = makeOrder();
    expect(
      decideRazorpayCancelOutcome({
        order,
        configId: CONFIG_ID,
        paymentData: { order_token: order.accessToken },
        cancelResponseStatus: '',
      }),
    ).toEqual({ kind: 'cancelled', sendPaymentResult: null });
  });

  test('unknown order is unauthorized', () => {
    expect(
      decideRazorpayCancelOutcome({
        order: null,
        configId: CONFIG_ID,
        paymentData: { order_token: 'x' },
        cancelResponseStatus: 'CANCELLED',
      }),
    ).toEqual({ kind: 'unauthorized', reason: 'order-mismatch' });
  });
});

describe('kiosk payment request helpers', () => {
  test('builds request data and attaches signature', () => {
    const order = makeOrder({ amountTotal: 250 });
    const { request, referenceId } = prepareRazorpayKioskPayment({
      configId: order.configId,
      orderUuid: order.uuid,
      paymentMethodId: PAYMENT_METHOD_ID,
      currencyName: order.currencyName,
      amountTotal: order.amountTotal,
    });
    expect(request).toEqual({ amount: 250, referenceId });

    const response = attachRazorpaySignature(
      { p2pRequestId: 777, success: true },
      referenceId,
      SECRET,
    );
    expect(response.p2pRequestId).toBe(777);
    expect(response.success).toBe(true);
    expect(response.razorpay_signature).toBe(razorpaySignTransaction(SECRET, '777', referenceId));
  });

  test('does not attach signature when no p2pRequestId', () => {
    const response = attachRazorpaySignature({ error: 'nope' }, 'ref', SECRET);
    expect(response).not.toHaveProperty('razorpay_signature');
  });

  test('buildRazorpayKioskPaymentRequest exposes amount + referenceId', () => {
    const req = buildRazorpayKioskPaymentRequest({
      configId: 1,
      orderUuid: 'u',
      paymentMethodId: 2,
      currencyName: 'INR',
      amountTotal: 10,
    });
    expect(req.amount).toBe(10);
    expect(req.referenceId).toHaveLength(40); // sha1 hex
  });

  test('buildRazorpayRegisteredPayment maps response fields', () => {
    const order = makeOrder();
    const payment = buildRazorpayRegisteredPayment(order, PAYMENT_METHOD_ID, {
      paymentCardType: 'DEBIT',
      nameOnCard: 'A',
      txnId: 'T1',
      authCode: 'C',
      paymentCardBrand: 'MC',
      acquirerCode: 'ICICI',
      cardLastFourDigit: '1111',
      paymentMode: 'UPI',
      externalRefNumber: 'ref',
      reverseReferenceNumber: 'rev',
    });
    expect(payment).toMatchObject({
      amount: 100,
      payment_method_id: PAYMENT_METHOD_ID,
      card_type: 'DEBIT',
      cardholder_name: 'A',
      transaction_id: 'T1',
      payment_status: 'done',
      pos_order_id: 1,
      payment_method_authcode: 'C',
      card_brand: 'MC',
      payment_method_issuer_bank: 'ICICI',
      card_no: '1111',
      payment_method_payment_mode: 'UPI',
      payment_ref_no: 'ref',
      razorpay_reverse_ref_no: 'rev',
    });
  });
});
