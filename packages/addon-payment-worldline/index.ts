// Public entry point: pure ports of Odoo 20 `payment_worldline` (Worldline
// payment provider constants, request signing, reference truncation, hosted
// checkout and payment payloads, notification processing and webhook
// signature checks). Implementation lives in lib/ and is private
// (packages/README.md). HTTP, ORM records, controllers, views and assets are
// not ported; docs/diff/payment_worldline.md maps every method to ported, gap
// or out of scope.

export type { PaymentStatusGroup, ProviderField } from './lib/const';
export {
  DEFAULT_PAYMENT_METHOD_CODES,
  LIVE_API_URL,
  MAX_REFERENCE_LENGTH,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  PROVIDER_CODE,
  PROVIDER_DEFAULTS,
  PROVIDER_FIELDS,
  PROVIDER_SELECTION,
  REDIRECT_PAYMENT_METHODS,
  REFERENCE_PREFIX,
  RETURN_URL,
  TEST_API_URL,
  VALID_RESPONSE_CODES,
  WEBHOOK_URL,
} from './lib/const';

export type {
  FeatureSupport,
  RequestHeadersInput,
  SignatureInput,
  WorldlineErrorResponse,
} from './lib/provider';
export {
  buildRequestHeaders,
  buildRequestUrl,
  calculateSignature,
  formatDateRfc1123,
  getApiUrl,
  getDefaultPaymentMethodCodes,
  getFeatureSupport,
  parseResponseError,
} from './lib/provider';

export type { ReferenceInput, ReferenceResult } from './lib/reference';
export { computeReference, singularizeReferencePrefix } from './lib/reference';

export { splitPartnerName, toMajorCurrencyUnits, toMinorCurrencyUnits } from './lib/currency';

export type {
  AmountOfMoney,
  BillingAddress,
  CardPaymentMethodInput,
  CheckoutCurrency,
  CheckoutCustomer,
  CheckoutOrder,
  CheckoutPartner,
  CheckoutPaymentMethod,
  CheckoutSessionInput,
  CheckoutSessionPayload,
  ContactDetails,
  HostedCheckoutInput,
  PaymentProductFilters,
  PersonalInformation,
  RedirectPaymentMethodInput,
} from './lib/checkout';
export { buildCheckoutSessionPayload, buildReturnUrl } from './lib/checkout';

export type {
  IdempotencyKeyInput,
  PaymentRequestInput,
  PaymentRequestPayload,
} from './lib/payment';
export { buildPaymentRequestPayload, generateIdempotencyKey } from './lib/payment';

export type {
  AmountData,
  AmountDataInput,
  ApplyUpdatesInput,
  JsonObject,
  PaymentUpdate,
  TokenValues,
  TokenValuesInput,
  TransactionState,
} from './lib/notification';
export {
  applyPaymentUpdates,
  extractAmountData,
  extractPaymentMethodData,
  extractReference,
  extractTokenValues,
  mapPaymentMethodCode,
} from './lib/notification';

export type { ProviderLike } from './lib/controller';
export {
  computeWebhookSignature,
  extractCreatedPaymentOutput,
  isValidWorldlineProvider,
  verifySignature,
} from './lib/controller';

export type {
  ForceFlowValues,
  ProcessingValuesDecision,
  ProcessingValuesInput,
} from './lib/processing';
export { getSpecificProcessingValues, shouldForceRedirectFlow } from './lib/processing';
