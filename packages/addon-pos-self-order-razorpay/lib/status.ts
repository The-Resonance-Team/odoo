/**
 * Razorpay self-order status/cancel decisions.
 *
 * Odoo 20 source: odoo-old/addons/pos_self_order_razorpay/controllers/orders.py
 * (razorpay_payment_status, razorpay_cancel_status, call_bus_service).
 *
 * The HTTP route, ORM lookups, Razorpay API calls and bus notifications are
 * runtime concerns; this module ports the pure decisions: request validation,
 * status-to-action mapping, and the registered payment values.
 */
import { consteq, razorpayReferenceId, razorpaySignTransaction } from './reference';

/** Minimal order view used by the controller decisions. */
export interface RazorpaySelfOrder {
  readonly id: number;
  readonly accessToken: string;
  readonly amountTotal: number;
  readonly configId: number;
  readonly currencyName: string;
  readonly uuid: string;
  readonly selfOrderingMode: string;
}

/** Payment data sent by the kiosk when polling/cancelling. */
export interface RazorpayKioskPaymentData {
  readonly p2pRequestId?: string | number | null;
  readonly razorpay_signature?: string | null;
  readonly order_token?: string | null;
}

/** Razorpay status response fields read by the controller. */
export interface RazorpayStatusResponse {
  readonly status?: string | null;
  readonly externalRefNumber?: string | null;
  readonly paymentCardType?: string | null;
  readonly nameOnCard?: string | null;
  readonly txnId?: string | number | null;
  readonly authCode?: string | null;
  readonly paymentCardBrand?: string | null;
  readonly acquirerCode?: string | null;
  readonly cardLastFourDigit?: string | null;
  readonly paymentMode?: string | null;
  readonly reverseReferenceNumber?: string | null;
}

/** The pos.payment values registered when a Razorpay payment is AUTHORIZED. */
export interface RazorpayRegisteredPayment {
  readonly amount: number;
  readonly payment_method_id: number;
  readonly card_type: string | null | undefined;
  readonly cardholder_name: string | null | undefined;
  readonly transaction_id: string | number | null | undefined;
  readonly payment_status: 'done';
  readonly pos_order_id: number;
  readonly payment_method_authcode: string | null | undefined;
  readonly card_brand: string | null | undefined;
  readonly payment_method_issuer_bank: string | null | undefined;
  readonly card_no: string | null | undefined;
  readonly payment_method_payment_mode: string | null | undefined;
  readonly payment_ref_no: string | null | undefined;
  readonly razorpay_reverse_ref_no: string | null | undefined;
}

export type RazorpayStatusOutcome =
  | {
      readonly kind: 'unauthorized';
      readonly reason:
        | 'order-mismatch'
        | 'missing-signature'
        | 'invalid-signature'
        | 'reference-mismatch';
    }
  | {
      readonly kind: 'authorized';
      readonly payment: RazorpayRegisteredPayment;
      readonly markOrderPaid: true;
      readonly sendPaymentResult: 'Success' | null;
    }
  | { readonly kind: 'declined'; readonly sendPaymentResult: 'fail' }
  | { readonly kind: 'pending'; readonly sendPaymentResult: null; readonly status: string };

export type RazorpayCancelOutcome =
  | { readonly kind: 'unauthorized'; readonly reason: 'order-mismatch' }
  | { readonly kind: 'cancelled'; readonly sendPaymentResult: 'fail' | null };

/**
 * The order lookup guard used by both endpoints (orders.py:14-22, 65-73):
 * the order must belong to the verified config and its access token must match
 * the token supplied in payment_data.
 */
export function matchesRazorpayOrder(
  order: Pick<RazorpaySelfOrder, 'configId' | 'accessToken'>,
  configId: number,
  paymentData: RazorpayKioskPaymentData,
): boolean {
  return order.configId === configId && order.accessToken === String(paymentData.order_token ?? '');
}

/**
 * Build the registered payment values (orders.py:38-54).
 */
export function buildRazorpayRegisteredPayment(
  order: Pick<RazorpaySelfOrder, 'id' | 'amountTotal'>,
  paymentMethodId: number,
  response: RazorpayStatusResponse,
): RazorpayRegisteredPayment {
  return {
    amount: order.amountTotal,
    payment_method_id: paymentMethodId,
    card_type: response.paymentCardType,
    cardholder_name: response.nameOnCard,
    transaction_id: response.txnId,
    payment_status: 'done',
    pos_order_id: order.id,
    payment_method_authcode: response.authCode,
    card_brand: response.paymentCardBrand,
    payment_method_issuer_bank: response.acquirerCode,
    card_no: response.cardLastFourDigit,
    payment_method_payment_mode: response.paymentMode,
    payment_ref_no: response.externalRefNumber,
    razorpay_reverse_ref_no: response.reverseReferenceNumber,
  };
}

/**
 * Decide the outcome of `razorpay_payment_status` (orders.py:14-63).
 *
 * The caller must have verified the pos config and located the order; pass
 * `order = null` when the order lookup failed. The caller performs the
 * external `razorpay_fetch_payment_status` call and supplies its response.
 */
export function decideRazorpayStatusOutcome(input: {
  readonly order: RazorpaySelfOrder | null;
  readonly configId: number;
  readonly paymentMethodId: number;
  readonly paymentData: RazorpayKioskPaymentData;
  readonly secret: string | Uint8Array;
  readonly statusResponse: RazorpayStatusResponse;
}): RazorpayStatusOutcome {
  const { order, configId, paymentData, paymentMethodId, secret, statusResponse } = input;
  if (!order || !matchesRazorpayOrder(order, configId, paymentData)) {
    return { kind: 'unauthorized', reason: 'order-mismatch' };
  }

  const referenceId = razorpayReferenceId({
    configId: order.configId,
    orderUuid: order.uuid,
    paymentMethodId,
    currencyName: order.currencyName,
    amountTotal: order.amountTotal,
  });
  // Odoo: str(payment_data.get('p2pRequestId') or '')
  const rawP2p = paymentData.p2pRequestId;
  const p2pRequestId = rawP2p ? String(rawP2p) : '';
  const rawSig = paymentData.razorpay_signature;
  const providedSignature = rawSig ? String(rawSig) : '';
  if (!p2pRequestId || !providedSignature) {
    return { kind: 'unauthorized', reason: 'missing-signature' };
  }
  const expectedSignature = razorpaySignTransaction(secret, p2pRequestId, referenceId);
  if (!consteq(providedSignature, expectedSignature)) {
    return { kind: 'unauthorized', reason: 'invalid-signature' };
  }

  const paymentStatus = statusResponse.status;
  if (paymentStatus === 'AUTHORIZED') {
    const externalRef = String(statusResponse.externalRefNumber ?? '');
    if (!consteq(externalRef, referenceId)) {
      return { kind: 'unauthorized', reason: 'reference-mismatch' };
    }
    return {
      kind: 'authorized',
      payment: buildRazorpayRegisteredPayment(order, paymentMethodId, statusResponse),
      markOrderPaid: true,
      sendPaymentResult: order.selfOrderingMode === 'kiosk' ? 'Success' : null,
    };
  }

  if (paymentStatus === 'FAILED' || !paymentStatus) {
    return { kind: 'declined', sendPaymentResult: 'fail' };
  }

  // Any other non-empty status (e.g. PENDING/ISSUED): Odoo returns the response
  // without registering a payment or sending a bus notification.
  return { kind: 'pending', sendPaymentResult: null, status: String(paymentStatus) };
}

/**
 * Decide the outcome of `razorpay_cancel_status` (orders.py:65-83).
 *
 * `cancelResponseStatus` is the `status` field from the Razorpay cancel
 * response. The caller performs the external cancel call.
 */
export function decideRazorpayCancelOutcome(input: {
  readonly order: RazorpaySelfOrder | null;
  readonly configId: number;
  readonly paymentData: RazorpayKioskPaymentData;
  readonly cancelResponseStatus?: string | null;
}): RazorpayCancelOutcome {
  const { order, configId, paymentData, cancelResponseStatus } = input;
  if (!order || !matchesRazorpayOrder(order, configId, paymentData)) {
    return { kind: 'unauthorized', reason: 'order-mismatch' };
  }
  return {
    kind: 'cancelled',
    sendPaymentResult: cancelResponseStatus ? 'fail' : null,
  };
}
