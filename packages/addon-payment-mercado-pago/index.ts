// Public entry point: pure ports of Odoo 20 payment_mercado_pago (the
// Mercado Pago payment provider: constants, provider constraints and request
// helpers, transaction payloads and payment data processing, controller
// decisions and the payment form branches). Implementation lives in lib/ and
// is private (packages/README.md). ORM wiring, recordsets, controllers, views,
// templates, assets and translations stay with the caller;
// docs/diff/payment_mercado_pago.md maps every method.

export type { TransactionState } from './lib/const';
export {
  API_URL,
  COUNTRY_LOCALES,
  CURRENCY_DECIMALS,
  CURRENCY_MAPPING,
  DEFAULT_PAYMENT_METHOD_CODES,
  ERROR_MESSAGE_MAPPING,
  isSupportedCountry,
  OAUTH_RETURN_ROUTE,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_RETURN_ROUTE,
  PLATFORM_ID,
  PROVIDER_CODE,
  PROVIDER_NAME,
  PROXY_URL,
  SUPPORTED_COUNTRIES,
  TRANSACTION_STATUS_MAPPING,
  WEBHOOK_ROUTE,
} from './lib/const';

export type { FieldSpec, FieldType } from './lib/fields';
export {
  PAYMENT_PROVIDER_FIELDS,
  PAYMENT_TOKEN_FIELDS,
  PROVIDER_CODE_SELECTION,
} from './lib/fields';

export type {
  CurrencyConstraintValues,
  InlineFormValuesInput,
  LiveChangeValues,
  LocaleValues,
  OnboardingAction,
  OnboardingCheckValues,
  OnboardingUrlValues,
  ProviderLike,
  ProviderPartition,
  ResetValues,
  TokenizationConstraintValues,
} from './lib/provider';
export {
  accountCountryCurrency,
  buildOnboardingUrl,
  checkCurrencyIsSupported,
  checkCredentialsBeforeTokenization,
  checkOnboardingAllowed,
  defaultPaymentMethodCodes,
  inlineFormValues,
  isLiveChangeBlocked,
  mercadoPagoLocale,
  onboardingAction,
  partitionProvidersForValidation,
  resetValues,
  supportsTokenization,
  VALIDATION_NOT_SUPPORTED_REASON,
} from './lib/provider';

export type {
  AccessTokenResponse,
  AccessTokenState,
  RefreshTokenPayloadValues,
  RequestHeaderValues,
  RequestUrlOptions,
} from './lib/provider-requests';
export {
  ACCESS_TOKEN_BACKDATE_MS,
  accessTokenExpiry,
  accessTokenWriteValues,
  buildRequestHeaders,
  buildRequestUrl,
  isAccessTokenValid,
  parseResponseError,
  refreshTokenPayload,
} from './lib/provider-requests';

export type {
  BasePayloadValues,
  BaseRequestPayload,
  CofPayload,
  CofPayloadValues,
  PaymentRequestPayload,
  PaymentRequestValues,
  PreferenceRequestPayload,
  PreferenceRequestValues,
  RenderingValues,
  TokenPaymentRequestPayload,
  TokenPaymentRequestValues,
} from './lib/transaction-payloads';
export {
  baseRequestPayload,
  cofPayload,
  convertAmount,
  paymentRequestPayload,
  preferenceRequestPayload,
  renderingValues,
  tokenPaymentRequestPayload,
} from './lib/transaction-payloads';

export type {
  AmountData,
  ApplyUpdatesPlan,
  CardCreationPayload,
  PaymentData,
  TokenValues,
} from './lib/transaction-processing';
export {
  cardCreationPayload,
  customerEmail,
  customerIdFromSearch,
  errorMessage,
  extractAmountData,
  extractReference,
  mapPaymentMethodType,
  needsTokenCreation,
  paymentMethodCode,
  planApplyUpdates,
  tokenValues,
} from './lib/transaction-processing';

export type {
  AuthorizationProxyPayload,
  AuthorizationResponse,
  AuthorizationReturnPlan,
  AuthorizationReturnValues,
  DirectPaymentPayload,
  DirectPaymentValues,
  WebhookNotification,
  WebhookProcessingData,
} from './lib/controllers';
export {
  authorizationWriteValues,
  directPaymentPayload,
  planAuthorizationReturn,
  shouldProcessRedirect,
  shouldProcessWebhook,
  verifiedReferenceMatches,
  WEBHOOK_PROCESSED_ACTIONS,
  webhookProcessingData,
} from './lib/controllers';

export type {
  CardBrickSettings,
  DirectFlowErrorPlan,
  DirectFlowRpcPayload,
  InlineFormPlan,
  InlineFormPlanValues,
  InlineFormValues,
  InitiateFlowPlan,
  MercadoPagoFormData,
  ProcessingValues,
} from './lib/payment-form';
export {
  brickContainerId,
  cardBrickSettings,
  directFlowRpcPayload,
  planDirectFlowError,
  planInlineForm,
  planInitiatePaymentFlow,
} from './lib/payment-form';
