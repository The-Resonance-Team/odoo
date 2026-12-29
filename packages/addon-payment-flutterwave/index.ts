// Public entry point: pure ports of Odoo 20 payment_flutterwave behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM models,
// controllers, QWeb views, assets and translations are not ported;
// docs/diff/payment_flutterwave.md maps every method to ported, gap or out of
// scope.

export type { PaymentStatusCategory } from './lib/const';
export {
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  PROVIDER_CODE,
  PROVIDER_ON_DELETE,
  PROVIDER_SELECTION,
  SUPPORTED_CURRENCIES,
} from './lib/const';

export type { ProviderKeyFieldSpec, TokenFieldSpec } from './lib/fields';
export { PROVIDER_KEY_FIELDS, TOKEN_FIELDS } from './lib/fields';

export { AUTH_RETURN_URL, RETURN_URL, WEBHOOK_URL } from './lib/routes';

export type {
  CurrencyLike,
  FeatureSupportUpdates,
  ProviderCodeLike,
  RejectedProvider,
  ReportReason,
  ResponsePayload,
  ValidationProviderFilter,
} from './lib/provider';
export {
  FLUTTERWAVE_API_BASE_URL,
  buildRequestHeaders,
  buildRequestUrl,
  defaultPaymentMethodCodes,
  featureSupportUpdates,
  filterSupportedCurrencies,
  filterValidationProviders,
  parseResponseContent,
  parseResponseError,
} from './lib/provider';

export type { ReferencePrefix, ReferencePrefixInput } from './lib/reference';
export { computeReferencePrefix, singularizeReferencePrefix } from './lib/reference';

export type {
  AmountData,
  ApplyUpdatesPlan,
  AuthorizationPendingInput,
  FlutterwaveAuthorization,
  FlutterwaveCard,
  FlutterwaveCustomer,
  FlutterwaveMeta,
  FlutterwavePaymentData,
  ReferencePaymentData,
  TokenValues,
  TransactionState,
} from './lib/payment-data';
export {
  extractAmountData,
  extractReference,
  extractTokenValues,
  isAuthorizationPending,
  mapPaymentMethodCode,
  paymentMethodType,
  paymentStatusCategory,
  planApplyUpdates,
} from './lib/payment-data';

export type {
  PaymentLinkInput,
  PaymentLinkPayload,
  PaymentLinkRenderingValues,
  TokenChargeData,
  TokenChargeInput,
} from './lib/payloads';
export {
  buildPaymentLinkPayload,
  buildTokenChargeData,
  normalizePartnerPhone,
  paymentLinkRenderingValues,
} from './lib/payloads';

export type {
  RedirectNotification,
  VerifyRequest,
  WebhookPayload,
  WebhookPlan,
  WebhookSignatureCheck,
} from './lib/controller';
export {
  PAYMENTS_ENDPOINT,
  TOKENIZED_CHARGES_ENDPOINT,
  VERIFY_ENDPOINT,
  buildVerifyRequest,
  checkWebhookSignature,
  parseAuthorizationResponse,
  planWebhookProcessing,
  shouldVerifyRedirect,
} from './lib/controller';

export type { TokenFlowProcessingValues } from './lib/payment-form';
export { shouldForceRedirectForTokenFlow } from './lib/payment-form';
