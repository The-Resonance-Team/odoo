import { describe, expect, test } from 'bun:test';

import {
  attachRazorpaySignature,
  buildRazorpayKioskPaymentRequest,
  buildRazorpayRegisteredPayment,
  decideRazorpayCancelOutcome,
  decideRazorpayStatusOutcome,
  matchesRazorpayOrder,
  prepareRazorpayKioskPayment,
  razorpayReferenceId,
  razorpaySignTransaction,
} from '../index';
import type { RazorpaySelfOrder, RazorpayStatusResponse } from '../index';

// Odoo 20 source: odoo-old/addons/pos_self_order_razorpay/controllers/orders.py
// and tests/test_razorpay_payment_status.py (TestRazorpayPaymentStatus)

const SECRET = 'test-db-secret';
const CONFIG_ID = 10;
const PAYMENT_METHOD_ID = 99;

function makeOrder(overrides: Partial<RazorpaySelfOrder> = {}): RazorpaySelfOrder {
  return {
    id: 1,
    accessToken: 'order-token-1',
    amountTotal: 100,
    configId: CONFIG_ID,
    currencyName: 'INR',
    uuid: 'uuid-1',
    selfOrderingMode: 'kiosk',
    ...overrides,
  };
}

function makeStatusResponse(
  order: RazorpaySelfOrder,
  p2pRequestId: number,
  overrides: Partial<RazorpayStatusResponse> = {},
): RazorpayStatusResponse {
  const referenceId = razorpayReferenceId({
    configId: order.configId,
    orderUuid: order.uuid,
    paymentMethodId: PAYMENT_METHOD_ID,
    currencyName: order.currencyName,
    amountTotal: order.amountTotal,
  });
  return {
    status: 'AUTHORIZED',
    externalRefNumber: referenceId,
    p2pRequestId: undefined as never,
    nameOnCard: 'Test User',
    txnId: 555,
    authCode: 'AUTH',
    paymentCardType: 'CREDIT',
    paymentCardBrand: 'VISA',
    acquirerCode: 'HDFC',
    cardLastFourDigit: '4242',
    paymentMode: 'CARD',
    reverseReferenceNumber: 'RRN1',
    ...overrides,
  } as RazorpayStatusResponse;
}

function startKioskPayment(order: RazorpaySelfOrder, p2pRequestId: number) {
  const { request, referenceId } = prepareRazorpayKioskPayment({
    configId: order.configId,
    orderUuid: order.uuid,
    paymentMethodId: PAYMENT_METHOD_ID,
    currencyName: order.currencyName,
    amountTotal: order.amountTotal,
  });
  const signature = razorpaySignTransaction(SECRET, String(p2pRequestId), referenceId);
  return { request, referenceId, p2pRequestId, signature };
}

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
