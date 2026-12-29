// Public entry point: pure ports of Odoo 20's payment_xendit addon.
// Implementation lives in lib/ and is private (packages/README.md). The ORM wiring, HTTP
// requests, recordsets, views, assets and translations are not ported; docs/diff/payment_xendit.md
// maps every method to ported, unknown or out of scope.

export {
  CURRENCY_DECIMALS,
  DEFAULT_PAYMENT_METHOD_CODES,
  FPX_METHODS,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  PAYMENT_STATUS_URL,
  SUPPORTED_CURRENCIES,
  V3_TOKEN_ID_PREFIX,
  XENDIT_API_BASE_URL,
  XENDIT_PROVIDER_CODE,
  XENDIT_RETURN_URL,
  XENDIT_V3_API_VERSION,
  XENDIT_WEBHOOK_URL,
} from './lib/const';
export type { PaymentStatusKey } from './lib/const';

export { urlEncode, urlJoin } from './lib/urls';

export { floatRoundDown, getRoundedAmount } from './lib/rounding';
export type { RoundedAmountInput } from './lib/rounding';

export type { FeatureSupportFields } from './lib/provider';
export {
  buildRequestAuth,
  buildRequestHeaders,
  buildRequestUrl,
  computeFeatureSupportFields,
  getDefaultPaymentMethodCodes,
  getSupportedCurrencies,
  getValidationCurrencyName,
  parseResponseError,
} from './lib/provider';

export type {
  InvoiceRequestCustomer,
  InvoiceRequestPayload,
  InvoiceRequestPayloadInput,
  SessionRenderingValues,
  XenditPayload,
} from './lib/transaction-payloads';
export {
  buildInvoiceRequestPayload,
  getReturnUrl,
  getSessionProviderReference,
  getSessionRenderingValues,
  splitPartnerName,
} from './lib/transaction-payloads';

export type {
  LegacyTokenChargePayload,
  LegacyTokenChargePayloadInput,
  TokenChargeKind,
  TokenChargePayload,
  TokenChargePayloadInput,
} from './lib/token-charge-payloads';
export {
  buildLegacyTokenChargePayload,
  buildTokenChargePayload,
  getTokenChargeKind,
  hasTokenReference,
} from './lib/token-charge-payloads';

export type {
  ExtractedAmountData,
  PaymentErrorDecision,
  PaymentState,
  PaymentStatusDecision,
  SyncEndpoint,
} from './lib/transaction-processing';
export {
  extractAmountData,
  extractReference,
  getPaymentStatusDecision,
  getProviderReference,
  getSyncEndpoint,
  isTokenActivationEvent,
  resolvePaymentMethodCode,
  stripReferenceSuffix,
} from './lib/transaction-processing';

export type {
  PendingAuthenticationInput,
  PendingAuthenticationPlan,
  TokenValues,
} from './lib/transaction-token';
export {
  extractTokenValues,
  findRedirectCustomerUrl,
  needsPaymentTokenFetch,
  planPendingAuthentication,
  resolveFetchedAuthenticationUrl,
} from './lib/transaction-token';

export type {
  ReturnHandlingInput,
  ReturnPlan,
  ReturnTransactionLookup,
  WebhookEnvelope,
} from './lib/webhook';
export {
  getReturnTransactionLookup,
  isSuccessfulReturn,
  planReturnHandling,
  strToBool,
  unwrapWebhookData,
} from './lib/webhook';

export type { TokenFlowInput } from './lib/payment-form';
export {
  getAuthenticationNavigation,
  resolveAuthenticationUrl,
  shouldRedirectToAuthenticationUrl,
} from './lib/payment-form';
