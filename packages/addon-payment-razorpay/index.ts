// Public entry point: pure ports of Odoo 20 payment_razorpay (Razorpay payment
// provider decisions, payloads, signatures, mandates and update plans).
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/payment_razorpay.md maps every Odoo method to ported, gap or out of
// scope.

// --- Constants and status mapping -----------------------------------------
export {
  DEFAULT_PAYMENT_METHOD_CODES,
  FALLBACK_PAYMENT_METHOD_CODES,
  HANDLED_WEBHOOK_EVENTS,
  MANDATE_MAX_AMOUNT,
  OAUTH_SUPPORTED_COUNTRY_CODES,
  OAUTH_URL,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  REDIRECT_PAYMENT_METHOD_CODES,
  SUPPORTED_CURRENCIES,
  paymentStatusGroup,
} from './lib/const';
export type { PaymentStatusGroup } from './lib/const';

// --- URL helpers ----------------------------------------------------------
export { urlEncode, urlJoin } from './lib/url';

// --- Signatures ----------------------------------------------------------
export {
  calculateRedirectSignature,
  calculateWebhookSignature,
  hmacSha256Hex,
} from './lib/signature';
export type { RedirectSignatureData, SignaturePayload } from './lib/signature';

// --- Currency units and dates ---------------------------------------------
export { toMajorCurrencyUnits, toMinorCurrencyUnits } from './lib/currency';
export { tokenExpireAt } from './lib/datetime';

// --- Provider ------------------------------------------------------------
export {
  OAUTH_RETURN_URL,
  authorizationUrl,
  checkCredentials,
  credentialsErrorMessage,
  getDefaultPaymentMethodCodes,
  getResetValues,
  getValidationAmount,
  isOauthSupported,
  isSupportedCurrency,
  onboardingPlan,
  razorpayFeatureSupport,
  refreshAccessTokenValues,
  webhookPayload,
  webhookSecretFromUuid,
} from './lib/provider';
export type {
  CredentialsCheckInput,
  CredentialsError,
  OnboardingInput,
  OnboardingPlan,
  RazorpayFeatureSupport,
  RefreshAccessTokenResponse,
  RefreshAccessTokenValues,
  ResetValues,
  WebhookPayload,
} from './lib/provider';

// --- Provider request helpers --------------------------------------------
export {
  accessTokenNeedsRefresh,
  authorizationHeader,
  parseResponseError,
  requestAuth,
  requestUrl,
} from './lib/request';
export type { AccessTokenRefreshInput, RequestAuth } from './lib/request';

// --- Mandates and limits -------------------------------------------------
export {
  getMandateMaxAmount,
  limitExceedWarning,
  mandateMaxAmountInr,
  warningMandateMaxAmountInr,
} from './lib/mandate';
export type { LimitWarningInput, MandateMaxAmountInput } from './lib/mandate';

// --- Transaction payloads and decisions ----------------------------------
export {
  RAZORPAY_RETURN_URL,
  capturePayload,
  customerPayload,
  getSpecificProcessingValues,
  phoneValidationErrorMessage,
  prepareOrderPayload,
  recurringPaymentPayload,
  referencePrefix,
  refundPayload,
  retryGuardCutoff,
  retryGuardDomain,
  retryGuardErrorMessage,
  validatePhoneNumber,
  voidErrorMessage,
} from './lib/transaction';
export type {
  CurrencyInfo,
  CustomerPayload,
  Domain,
  OrderPayloadInput,
  PhoneValidationError,
  PhoneValidationResult,
  ProcessingValuesInput,
} from './lib/transaction';

// --- Update plans and extraction -----------------------------------------
export {
  applyUpdatesPlan,
  extractAmountData,
  extractTokenValues,
  hasTokenValues,
  refundTransactionValues,
  searchByReferencePlan,
} from './lib/updates';
export type {
  ApplyUpdatesInput,
  RazorpayPaymentData,
  RefundTransactionValues,
  SearchByReferencePlan,
  TokenValues,
  TransactionUpdate,
} from './lib/updates';

// --- Controllers ---------------------------------------------------------
export {
  oauthProviderValues,
  providerFormPath,
  returnRedirectPlan,
  webhookPlan,
} from './lib/controller';
export type {
  OAuthTokenResponse,
  RazorpayReturnData,
  ReturnRedirectPlan,
  WebhookNotification,
  WebhookPlan,
} from './lib/controller';

// --- Payment form interaction -------------------------------------------
export { inlineFormFlow, isFinalPaymentResponse, prepareRazorpayOptions } from './lib/payment-form';
export type {
  RazorpayHandlerResponse,
  RazorpayOptionsHandlers,
  RazorpayProcessingValues,
} from './lib/payment-form';
