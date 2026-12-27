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
  canBeAdjustedStripeLine,
  checkStripeSerialNumber,
  decideCaptureAfterPayment,
  extractStripeAccountMcc,
  findStripeRefundMatch,
  getCapturedCardAndTransactionId,
  getCardBrandFromPaymentMethodDetails,
  shouldCaptureOnZeroTipValidation,
  stripeCalculateAmount,
  stripeRefundIdType,
  type CaptureAfterPaymentDecision,
  type StripeAdjustableConfig,
  type StripeAdjustableLine,
  type StripeCaptureRequest,
  type StripeChargeLike,
  type StripeCurrency,
  type StripeFormParam,
  type StripePaymentIntentInput,
  type StripePaymentLineLike,
  type StripePaymentMethodDetails,
  type StripeProcessPaymentLike,
  type StripeProviderSelection,
  type StripeRefundIdType,
  type StripeRefundMatchInput,
  type StripeSerialConflict,
  type StripeSerialRecord,
} from './lib/stripe';
