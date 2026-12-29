// Public entry point: pure ports of Odoo 20 `pos_stripe` behavior.
//
// The Stripe POS payment-method decisions, intent/refund/capture request
// builders, account MCC extraction, and the pure terminal frontend decisions
// live in `lib/` and are private (packages/README.md). This file is the only
// public surface. Stripe SDK calls, HTTP requests, ORM writes, dialogs, POS
// store mutations and views are not ported; docs/diff/pos_stripe.md maps every
// method to ported, gap or out of scope.

export {
  STRIPE_POS_DATA_FIELDS,
  STRIPE_SELF_ORDER_ACTIONS,
  STRIPE_TERMINAL_PROVIDER,
  STRIPE_TERMINAL_PROVIDER_LABEL,
  appendPosDataFields,
  appendSelfOrderActions,
  appendTerminalProviderSelection,
  buildStripeCaptureRequest,
  buildStripePaymentIntentParams,
  buildStripeProviderAction,
  buildStripeRefundParams,
  checkStripeSerialNumber,
  extractStripeAccountMcc,
  stripeCalculateAmount,
  stripeRefundIdType,
  type StripeCaptureRequest,
  type StripeCurrency,
  type StripeFormParam,
  type StripePaymentIntentInput,
  type StripeProviderSelection,
  type StripeRefundIdType,
  type StripeSerialConflict,
  type StripeSerialRecord,
} from './lib/stripe';

export {
  canBeAdjustedStripeLine,
  decideCaptureAfterPayment,
  findStripeRefundMatch,
  getCapturedCardAndTransactionId,
  getCardBrandFromPaymentMethodDetails,
  shouldCaptureOnZeroTipValidation,
} from './lib/stripe.frontend';

export type {
  CaptureAfterPaymentDecision,
  StripeAdjustableConfig,
  StripeAdjustableLine,
  StripeChargeLike,
  StripePaymentLineLike,
  StripePaymentMethodDetails,
  StripeProcessPaymentLike,
  StripeRefundMatchInput,
} from './lib/stripe.frontend';
