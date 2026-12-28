/**
 * Kiosk payment-request decisions for pos_self_order_razorpay.
 *
 * Odoo 20 source: odoo-old/addons/pos_self_order_razorpay/models/pos_payment_method.py
 * (_payment_request_from_kiosk).
 */
import { razorpayReferenceId, razorpaySignTransaction } from './reference';
import type { RazorpayReferenceInput } from './reference';

/** The request payload sent to Razorpay for a kiosk/self-order payment. */
export interface RazorpayKioskPaymentRequest {
  readonly amount: number | string;
  readonly referenceId: string;
}

/** Minimal Razorpay payment response fields read by this addon. */
export interface RazorpayPaymentResponse {
  readonly p2pRequestId?: string | number | null;
  readonly error?: string | null;
  readonly [key: string]: unknown;
}

/**
 * Build the Razorpay terminal payment request data
 * (pos_payment_method.py:18-24).
 */
export function buildRazorpayKioskPaymentRequest(
  input: RazorpayReferenceInput & { readonly amountTotal: number | string },
): RazorpayKioskPaymentRequest {
  return {
    amount: input.amountTotal,
    referenceId: razorpayReferenceId(input),
  };
}

/**
 * Attach the self-order signature to a Razorpay payment response when a
 * `p2pRequestId` was issued (pos_payment_method.py:25-29).
 *
 * Returns a new object; the original response is not mutated.
 */
export function attachRazorpaySignature<T extends RazorpayPaymentResponse>(
  response: T,
  referenceId: string,
  secret: string | Uint8Array,
): T & { readonly razorpay_signature?: string } {
  const p2p = response.p2pRequestId;
  if (!p2p) {
    return { ...response };
  }
  return {
    ...response,
    razorpay_signature: razorpaySignTransaction(secret, String(p2p), referenceId),
  };
}

/**
 * The `_payment_request_from_kiosk` decision for a Razorpay payment method
 * (pos_payment_method.py:13-29), composed as pure steps.
 *
 * The caller is responsible for:
 * - checking the provider is `razorpay` (otherwise delegate to super);
 * - calling the external `razorpay_make_payment_request` with `request`.
 */
export function prepareRazorpayKioskPayment(
  input: RazorpayReferenceInput & { readonly amountTotal: number | string },
): { readonly request: RazorpayKioskPaymentRequest; readonly referenceId: string } {
  const referenceId = razorpayReferenceId(input);
  return {
    request: { amount: input.amountTotal, referenceId },
    referenceId,
  };
}
