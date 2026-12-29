// Public entry point: pure ports of Odoo 20 pos_self_order_razorpay behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: deterministic Razorpay reference id (SHA1 bound to
// config/order/payment method/currency/amount), the Odoo-hmac signature that
// binds a p2p request id to that reference, constant-time comparison, the
// kiosk payment-request data/signature attachment decision, and the
// status/cancel controller decisions (order/signature/reference validation,
// AUTHORIZED payment registration values, kiosk bus-result selection).
//
// The HTTP routes, ORM lookups/writes, Razorpay API calls, bus notifications,
// pos_self_order frontend (Razorpay service/payment page patches) and assets
// are runtime/UI concerns and are out of scope; docs/diff/pos_self_order_razorpay.md
// maps every method.

export type { RazorpayReferenceInput } from './lib/reference';
export {
  RAZORPAY_SELF_ORDER_HMAC_SCOPE,
  consteq,
  odooHmacPayload,
  odooHmacSha256,
  razorpayReferenceId,
  razorpaySignMessage,
  razorpaySignTransaction,
} from './lib/reference';

export type {
  RazorpayCancelOutcome,
  RazorpayKioskPaymentData,
  RazorpayRegisteredPayment,
  RazorpaySelfOrder,
  RazorpayStatusOutcome,
  RazorpayStatusResponse,
} from './lib/status';
export {
  buildRazorpayRegisteredPayment,
  decideRazorpayCancelOutcome,
  decideRazorpayStatusOutcome,
  matchesRazorpayOrder,
} from './lib/status';

export type { RazorpayKioskPaymentRequest, RazorpayPaymentResponse } from './lib/kiosk';
export {
  attachRazorpaySignature,
  buildRazorpayKioskPaymentRequest,
  prepareRazorpayKioskPayment,
} from './lib/kiosk';
