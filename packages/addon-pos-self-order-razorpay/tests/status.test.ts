import { describe, expect, test } from 'bun:test';

import { decideRazorpayStatusOutcome, matchesRazorpayOrder } from '../index';
import {
  CONFIG_ID,
  PAYMENT_METHOD_ID,
  SECRET,
  makeOrder,
  makeStatusResponse,
  startKioskPayment,
} from './helpers';

// Odoo 20 source: odoo-old/addons/pos_self_order_razorpay/controllers/orders.py
// and tests/test_razorpay_payment_status.py (TestRazorpayPaymentStatus)

describe('matchesRazorpayOrder', () => {
  test('matches when config and order token match', () => {
    const order = makeOrder();
    expect(
      matchesRazorpayOrder(order, CONFIG_ID, {
        order_token: 'order-token-1',
        p2pRequestId: 1,
        razorpay_signature: 's',
      }),
    ).toBe(true);
  });

  test('rejects wrong config', () => {
    const order = makeOrder();
    expect(matchesRazorpayOrder(order, 999, { order_token: 'order-token-1' })).toBe(false);
  });

  test('rejects wrong order token', () => {
    const order = makeOrder();
    expect(matchesRazorpayOrder(order, CONFIG_ID, { order_token: 'other' })).toBe(false);
  });
});

describe('decideRazorpayStatusOutcome (razorpay_payment_status)', () => {
  test('matching transaction succeeds (test_matching_transaction_succeeds)', () => {
    const order = makeOrder({ amountTotal: 100 });
    const { signature, p2pRequestId, referenceId } = startKioskPayment(order, 1000);
    const statusResponse = makeStatusResponse(order, p2pRequestId);

    const outcome = decideRazorpayStatusOutcome({
      order,
      configId: CONFIG_ID,
      paymentMethodId: PAYMENT_METHOD_ID,
      paymentData: {
        p2pRequestId,
        razorpay_signature: signature,
        order_token: order.accessToken,
      },
      secret: SECRET,
      statusResponse,
    });

    expect(outcome.kind).toBe('authorized');
    if (outcome.kind !== 'authorized') return;
    expect(outcome.markOrderPaid).toBe(true);
    expect(outcome.sendPaymentResult).toBe('Success');
    expect(outcome.payment.amount).toBe(100);
    expect(outcome.payment.payment_method_id).toBe(PAYMENT_METHOD_ID);
    expect(outcome.payment.pos_order_id).toBe(order.id);
    expect(outcome.payment.payment_status).toBe('done');
    expect(outcome.payment.cardholder_name).toBe('Test User');
    expect(outcome.payment.transaction_id).toBe(555);
    expect(outcome.payment.payment_ref_no).toBe(referenceId);
    expect(outcome.payment.card_no).toBe('4242');
  });

  test('replay on another order is rejected (test_replay_on_another_order_is_rejected)', () => {
    const cheapOrder = makeOrder({
      id: 1,
      amountTotal: 1,
      uuid: 'cheap',
      accessToken: 'tok-cheap',
    });
    const expensiveOrder = makeOrder({
      id: 2,
      amountTotal: 5000,
      uuid: 'expensive',
      accessToken: 'tok-exp',
    });
    const { signature, p2pRequestId } = startKioskPayment(cheapOrder, 1000);

    // Status response comes back as if paid for the cheap order's reference.
    const cheapStatus = makeStatusResponse(cheapOrder, p2pRequestId);
    const outcome = decideRazorpayStatusOutcome({
      order: expensiveOrder,
      configId: CONFIG_ID,
      paymentMethodId: PAYMENT_METHOD_ID,
      paymentData: {
        p2pRequestId,
        razorpay_signature: signature,
        order_token: expensiveOrder.accessToken,
      },
      secret: SECRET,
      statusResponse: cheapStatus,
    });

    expect(outcome.kind).toBe('unauthorized');
    if (outcome.kind === 'unauthorized') {
      expect(outcome.reason).toBe('invalid-signature');
    }
  });

  test('replay after amount change is rejected (test_replay_after_amount_change_is_rejected)', () => {
    const order = makeOrder({ amountTotal: 1 });
    const { signature, p2pRequestId } = startKioskPayment(order, 1000);
    // Amount changes after terminal approval but before status fetch.
    const changedOrder = { ...order, amountTotal: 5000 };
    const statusResponse = makeStatusResponse(order, p2pRequestId);

    const outcome = decideRazorpayStatusOutcome({
      order: changedOrder,
      configId: CONFIG_ID,
      paymentMethodId: PAYMENT_METHOD_ID,
      paymentData: {
        p2pRequestId,
        razorpay_signature: signature,
        order_token: changedOrder.accessToken,
      },
      secret: SECRET,
      statusResponse,
    });

    expect(outcome.kind).toBe('unauthorized');
  });

  test('missing or forged signature is rejected (test_missing_or_forged_signature_is_rejected)', () => {
    const order = makeOrder({ amountTotal: 100 });
    const { p2pRequestId } = startKioskPayment(order, 1000);
    const statusResponse = makeStatusResponse(order, p2pRequestId);

    for (const sig of [undefined, null, '', 'forged']) {
      const outcome = decideRazorpayStatusOutcome({
        order,
        configId: CONFIG_ID,
        paymentMethodId: PAYMENT_METHOD_ID,
        paymentData: {
          p2pRequestId,
          razorpay_signature: sig,
          order_token: order.accessToken,
        },
        secret: SECRET,
        statusResponse,
      });
      expect(outcome.kind).toBe('unauthorized');
    }
  });

  test('AUTHORIZED but externalRefNumber mismatch is unauthorized', () => {
    const order = makeOrder();
    const { signature, p2pRequestId } = startKioskPayment(order, 1000);
    const statusResponse = makeStatusResponse(order, p2pRequestId, {
      externalRefNumber: 'someone-elses-ref',
    });

    const outcome = decideRazorpayStatusOutcome({
      order,
      configId: CONFIG_ID,
      paymentMethodId: PAYMENT_METHOD_ID,
      paymentData: { p2pRequestId, razorpay_signature: signature, order_token: order.accessToken },
      secret: SECRET,
      statusResponse,
    });
    expect(outcome).toEqual({ kind: 'unauthorized', reason: 'reference-mismatch' });
  });

  test('FAILED status sends bus fail', () => {
    const order = makeOrder();
    const { signature, p2pRequestId } = startKioskPayment(order, 1000);
    const outcome = decideRazorpayStatusOutcome({
      order,
      configId: CONFIG_ID,
      paymentMethodId: PAYMENT_METHOD_ID,
      paymentData: { p2pRequestId, razorpay_signature: signature, order_token: order.accessToken },
      secret: SECRET,
      statusResponse: { status: 'FAILED' },
    });
    expect(outcome).toEqual({ kind: 'declined', sendPaymentResult: 'fail' });
  });

  test('falsy status sends bus fail', () => {
    const order = makeOrder();
    const { signature, p2pRequestId } = startKioskPayment(order, 1000);
    const outcome = decideRazorpayStatusOutcome({
      order,
      configId: CONFIG_ID,
      paymentMethodId: PAYMENT_METHOD_ID,
      paymentData: { p2pRequestId, razorpay_signature: signature, order_token: order.accessToken },
      secret: SECRET,
      statusResponse: { status: '' },
    });
    expect(outcome).toEqual({ kind: 'declined', sendPaymentResult: 'fail' });
  });

  test('pending status returns no side effects', () => {
    const order = makeOrder();
    const { signature, p2pRequestId } = startKioskPayment(order, 1000);
    const outcome = decideRazorpayStatusOutcome({
      order,
      configId: CONFIG_ID,
      paymentMethodId: PAYMENT_METHOD_ID,
      paymentData: { p2pRequestId, razorpay_signature: signature, order_token: order.accessToken },
      secret: SECRET,
      statusResponse: { status: 'PENDING' },
    });
    expect(outcome).toEqual({ kind: 'pending', sendPaymentResult: null, status: 'PENDING' });
  });

  test('unknown order is unauthorized', () => {
    const outcome = decideRazorpayStatusOutcome({
      order: null,
      configId: CONFIG_ID,
      paymentMethodId: PAYMENT_METHOD_ID,
      paymentData: { p2pRequestId: 1, razorpay_signature: 'x', order_token: 't' },
      secret: SECRET,
      statusResponse: { status: 'AUTHORIZED' },
    });
    expect(outcome).toEqual({ kind: 'unauthorized', reason: 'order-mismatch' });
  });

  test('non-kiosk mode does not send Success bus', () => {
    const order = makeOrder({ selfOrderingMode: 'mobile' });
    const { signature, p2pRequestId } = startKioskPayment(order, 1000);
    const statusResponse = makeStatusResponse(order, p2pRequestId);
    const outcome = decideRazorpayStatusOutcome({
      order,
      configId: CONFIG_ID,
      paymentMethodId: PAYMENT_METHOD_ID,
      paymentData: { p2pRequestId, razorpay_signature: signature, order_token: order.accessToken },
      secret: SECRET,
      statusResponse,
    });
    expect(outcome.kind).toBe('authorized');
    if (outcome.kind === 'authorized') {
      expect(outcome.sendPaymentResult).toBeNull();
    }
  });
});
