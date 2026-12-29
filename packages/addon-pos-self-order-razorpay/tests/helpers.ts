import {
  prepareRazorpayKioskPayment,
  razorpayReferenceId,
  razorpaySignTransaction,
} from '../index';
import type { RazorpaySelfOrder, RazorpayStatusResponse } from '../index';

// Odoo 20 source: odoo-old/addons/pos_self_order_razorpay/controllers/orders.py
// and tests/test_razorpay_payment_status.py (TestRazorpayPaymentStatus)

export const SECRET = 'test-db-secret';
export const CONFIG_ID = 10;
export const PAYMENT_METHOD_ID = 99;

export function makeOrder(overrides: Partial<RazorpaySelfOrder> = {}): RazorpaySelfOrder {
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

export function makeStatusResponse(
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

export function startKioskPayment(order: RazorpaySelfOrder, p2pRequestId: number) {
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
