// Public entry point: pure ports of Odoo 20 pos_razorpay behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: Razorpay terminal provider/config decisions, request body and endpoint
// construction, API response normalization (payment/status/cancel/refund),
// refund action decisions, refund-line selection/amount rules, reference hash
// composition and time conversion helpers. ORM writes, HTTP transport, the OWL
// frontend, views and neutralization SQL are out of scope; docs/diff/pos_razorpay.md
// maps every method.

export type {
  OpaqueId,
  RazorpayAllowedPaymentMode,
  RazorpayPaymentMethodConfig,
  RazorpayEndpoint,
  RazorpayErrorResult,
  RazorpayCancelErrorResult,
  RazorpayPaymentSuccess,
  RazorpayRefundSuccess,
  RazorpayAuthorizedStatus,
  RazorpayVoidOrRefundedStatus,
  RazorpayPendingStatus,
  RazorpayFailedStatus,
} from './lib/types';

export type {
  TerminalProviderSelection,
  RazorpayConfigInput,
  RazorpayPaymentLineRef,
} from './lib/config';
export {
  RAZORPAY_PROVIDER,
  RAZORPAY_PROVIDER_LABEL,
  RAZORPAY_INR_CURRENCY,
  RAZORPAY_DEMO_BASE_V2,
  RAZORPAY_PROD_BASE_V2,
  RAZORPAY_DEMO_BASE_V3,
  RAZORPAY_PROD_BASE_V3,
  addRazorpayProviderSelection,
  isRazorpayCurrencyAllowed,
  checkRazorpayTerminalCurrency,
  getRazorpayBaseUrl,
  getRazorpayEndpointUrl,
  buildRazorpayRequestParameters,
  buildRazorpayPaymentRequestBody,
  isRazorpayProvider,
  isRazorpayPaymentModeAllowed,
  normalizeAllowedPaymentMode,
  razorpayDeviceId,
  toRazorpayConfig,
} from './lib/config';

export type { RawRazorpayResponse } from './lib/response';
export {
  RAZORPAY_DEFAULT_PAYMENT_ERROR,
  RAZORPAY_DEFAULT_STATUS_ERROR,
  RAZORPAY_DEFAULT_CANCEL_ERROR,
  RAZORPAY_DEFAULT_REFUND_ERROR,
  RAZORPAY_CANCEL_SUCCESS_MESSAGE,
  RAZORPAY_TXN_FAILED_MESSAGE,
  RAZORPAY_DECODE_ERROR_MESSAGE,
  normalizeRazorpayPaymentResponse,
  normalizeRazorpayStatusResponse,
  normalizeRazorpayCancelResponse,
  normalizeRazorpayRefundResponse,
  mapRazorpayTransportError,
} from './lib/response';

export type {
  RazorpayRefundAction,
  RazorpayRefundCandidate,
  RazorpayAutoRefundLine,
} from './lib/refund';
export {
  RAZORPAY_PARTIAL_REFUND_PENDING_ERROR,
  RAZORPAY_ALREADY_VOIDED_ERROR,
  RAZORPAY_ALREADY_REFUNDED_ERROR,
  RAZORPAY_ADD_LINE_BLOCKED_MESSAGE,
  decideRazorpayRefundAction,
  razorpayRefundErrorMessage,
  selectRazorpayRefundOriginalLine,
  computeRazorpayRefundLineAmount,
  shouldBlockNewRazorpayRefundLine,
  planRazorpayAutoRefundLines,
} from './lib/refund';

export {
  RAZORPAY_REFERENCE_MISMATCH_ERROR,
  RAZORPAY_NEGATIVE_AMOUNT_ERROR,
  RAZORPAY_QUEUE_MESSAGE,
  RAZORPAY_INACTIVITY_ERROR,
  RAZORPAY_GMT55_OFFSET_MS,
  RAZORPAY_POLL_TIMEOUT_MS,
  RAZORPAY_INACTIVITY_TIMEOUT_MS,
  canProcessRazorpayPayment,
  buildRazorpayReferenceHashInput,
  hashRazorpayReference,
  buildRazorpayReferenceId,
  isRazorpayReferenceMatch,
  razorpayCreatedTimeToUtcMs,
  formatRazorpayUtcIso,
} from './lib/payment';
