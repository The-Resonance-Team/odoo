// Public entry point: pure ports of Odoo 20 payment_paymob (constants,
// provider decisions, transaction payload/extraction and notification
// normalization/signature). Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/payment_paymob.md maps every method to
// ported, gap or out of scope.

export type { PaymobCountryCode, PaymobCurrencyCode, SignatureField } from './lib/const';
export {
  API_MAPPING,
  CURRENCY_MAPPING,
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHODS_MAPPING,
  PAYMOB_COUNTRY_CODES,
  SIGNATURE_FIELDS,
  VISA_CURRENCY_DECIMALS,
} from './lib/const';

export type {
  IntegrationListParams,
  IntegrationUpdate,
  PaymobGateway,
  SyncNotificationAction,
} from './lib/gateways';
export {
  buildIntegrationListParams,
  buildIntegrationUpdatePlan,
  getSyncNotification,
  matchPaymobPaymentMethods,
} from './lib/gateways';

export type { RequestHeaderOptions } from './lib/provider';
export {
  buildRequestHeaders,
  buildRequestUrl,
  checkAvailableCountryCurrencyIds,
  currencyCodeForCountry,
  getDefaultPaymentMethodCodes,
  getPaymobApiUrl,
  parseResponseError,
  readAccessToken,
} from './lib/provider';

export type {
  PaymentRequestPayload,
  PaymentRequestPayloadInput,
  PaymobAmountData,
  PaymobCurrency,
  PaymobIntentionResponse,
  PaymobRenderingValues,
  PaymobTransactionDecision,
  ReferencePrefixInput,
} from './lib/transaction';
export {
  buildRenderingValues,
  decideTransactionState,
  extractAmountData,
  extractReference,
  preparePaymentRequestPayload,
  prepareReferencePrefix,
} from './lib/transaction';

export type { NormalizedPaymobData, PaymobRawPaymentData } from './lib/controller';
export { RETURN_URL, WEBHOOK_URL, computeSignature, normalizeResponse } from './lib/controller';
