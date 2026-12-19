// Public entry point: pure ports of Odoo 20 `payment_stripe` behavior.
//
// The Stripe provider decisions, intent and customer payloads, transaction data plans,
// webhook routing and signature verification, and shipping address values live in `lib/`
// and are private (packages/README.md). This file is the only public surface. The HTTP calls,
// ORM writes, controllers, views, assets and Apple Pay domain verification are not ported;
// docs/diff/payment-stripe.md maps every method to ported, gap or out of scope.

// const.py.
export {
  API_VERSION,
  COUNTRY_MAPPING,
  CURRENCY_DECIMALS,
  DEFAULT_PAYMENT_METHOD_CODES,
  HANDLED_WEBHOOK_EVENTS,
  INDIAN_MANDATES_SUPPORTED_CURRENCIES,
  PAYMENT_METHODS_MAPPING,
  PROXY_URL,
  SENSITIVE_KEYS,
  STATUS_MAPPING,
  SUPPORTED_COUNTRIES,
  type StripeStatusGroup,
} from './lib/const';

// Currency unit conversions.
export type { CurrencyRef } from './lib/amounts';
export { stripeDecimalNumber, toMajorCurrencyUnits, toMinorCurrencyUnits } from './lib/amounts';

// URLs and routes.
export {
  encodeUrlParams,
  joinUrl,
  STRIPE_APPLE_PAY_DOMAIN_ASSOCIATION_URL,
  STRIPE_ONBOARDING_REFRESH_URL,
  STRIPE_ONBOARDING_RETURN_URL,
  STRIPE_RETURN_URL,
  STRIPE_WEBHOOK_URL,
} from './lib/urls';

// Request shaping.
export type { StripeRequestHeadersInput } from './lib/request';
export {
  buildStripeRequestHeaders,
  buildStripeRequestUrl,
  parseStripeResponseError,
  STRIPE_API_URL,
} from './lib/request';

// payment.provider.
export type {
  FeatureSupport,
  OnboardingActionPlan,
  StripeWebhookCreationPayload,
  WebhookCreationPlan,
} from './lib/provider';
export {
  applyStripeFeatureSupport,
  buildWebhookCreationPayload,
  checkConnectedAccountIsLive,
  checkOnboardingOfLiveProviderIsCompleted,
  getStripeCountry,
  getStripeDefaultPaymentMethodCodes,
  getStripeWebhookUrl,
  planOnboardingAction,
  planWebhookCreation,
} from './lib/provider';

// Stripe Connect payloads.
export type {
  AccountLinkPayload,
  AccountLinkValues,
  CompanyConnectValues,
  StripeFormPayload,
} from './lib/connect';
export { buildAccountLinkPayload, buildConnectAccountPayload } from './lib/connect';

// Inline form values.
export type { InlineFormInput, InlineFormPartner, InlineFormValues } from './lib/inline-form';
export { buildInlineFormValues } from './lib/inline-form';

// payment.transaction intents and payloads.
export type {
  DirectPaymentIntentInput,
  IntentCreationPlan,
  MandateValues,
  PaymentIntentBaseInput,
  PaymentIntentInput,
  SpecificProcessingValues,
  StripeOperation,
  TokenPaymentIntentInput,
  TokenPaymentMethodValues,
} from './lib/intent';
export {
  buildMandateOptions,
  buildPaymentIntentPayload,
  buildSetupIntentPayload,
  buildSpecificProcessingValues,
  mapPaymentMethodType,
  planStripeIntentCreation,
} from './lib/intent';

// Customer and refund payloads.
export type { CustomerPartnerValues } from './lib/customer';
export { buildCustomerPayload, buildRefundPayload } from './lib/customer';

// payment.transaction data decisions.
export type {
  ExtractedAmountData,
  StripeChargeData,
  StripeIntentData,
  StripePaymentData,
  StripePaymentMethodData,
  StripeRefundData,
  StripeStateTarget,
  StripeStatusClassification,
  StripeTransactionOperation,
  TransactionLookupPlan,
  TransactionUpdatePlan,
} from './lib/transaction';
export {
  classifyStripeStatus,
  extractAmountData,
  planTransactionLookup,
  planTransactionUpdate,
  resolvePaymentMethodCode,
} from './lib/transaction';

// payment.token data decisions.
export type { ExtractedTokenValues, LegacyTokenMigration, TokenExtractionPlan } from './lib/token';
export { extractTokenValues, planLegacyTokenMigration } from './lib/token';

// Webhook handling.
export type {
  ChildTransactionNode,
  RefundPageRequest,
  StripeChargeLike,
  StripeRefundLike,
  StripeWebhookEvent,
  WebhookEventKind,
  WebhookEventPlan,
  WebhookSignatureFailureReason,
  WebhookSignatureResult,
} from './lib/webhook';
export {
  collectProcessedRefundIds,
  includePaymentIntentInPaymentData,
  includeRefundInPaymentData,
  includeSetupIntentInPaymentData,
  nextRefundPageRequest,
  parseSignatureHeader,
  planWebhookEvent,
  refundTransactionAmount,
  shouldProcessRefundEvent,
  unprocessedRefunds,
  verifyWebhookSignature,
  WEBHOOK_AGE_TOLERANCE,
} from './lib/webhook';

// Signature cryptography.
export { hmacSha256Hex, timingSafeEqual } from './lib/hmac';

// Shipping address values.
export type { ShippingPartnerValues, ShippingSourceInput } from './lib/shipping';
export {
  formatShippingAddress,
  includeShippingAddress,
  selectShippingPartner,
} from './lib/shipping';
