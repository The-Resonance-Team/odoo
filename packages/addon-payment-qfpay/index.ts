// Public entry point: pure ports of Odoo 20 payment_qfpay.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/payment_qfpay.md maps every Odoo method to ported, gap or out of
// scope.

export type { PaymentStatus, ProviderFieldSpec, SdkConfig, SupportedCurrency } from './lib/const';
export {
  DEFAULT_PAYMENT_METHOD_CODES,
  HANDLED_WEBHOOK_EVENTS,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_METHODS_SDK_MAPPING,
  PAYMENT_RETURN_ROUTE,
  PAYMENT_STATUS_MAPPING,
  PROVIDER_CODE_ONDELETE,
  PROVIDER_CODE_SELECTION,
  QFPAY_PROVIDER_CODE,
  QFPAY_PROVIDER_FIELDS,
  SDK_CONFIG,
  SUPPORTED_CURRENCIES,
  WEBHOOK_ROUTE,
} from './lib/const';

export { md5, md5Hex } from './lib/md5';

export type { SignaturePayload, SignatureValue } from './lib/signature';
export { calculateSignature, signingString } from './lib/signature';

export { joinUrl, urlencode } from './lib/url';

export type { JsonObject, RequestHeaders, ResponseContentDecision } from './lib/provider';
export {
  buildRequestHeaders,
  buildRequestUrl,
  checkCurrencyIsSupported,
  getDefaultPaymentMethodCodes,
  getSupportedCurrencies,
  parseResponseContent,
  parseResponseError,
  QFPAY_API_URLS,
} from './lib/provider';

export { toMajorUnits, toMinorUnits } from './lib/currency';

export type { SingularizeOptions } from './lib/reference';
export {
  isReferenceLengthValid,
  QFPAY_MAX_REFERENCE_LENGTH,
  singularizeReferencePrefix,
} from './lib/reference';

export type {
  PaymentIntentInput,
  PaymentIntentPayload,
  ProcessingValuesInput,
  QfpayProcessingValues,
  TransactionProcessingError,
} from './lib/intent';
export {
  buildPaymentIntentPayload,
  buildProcessingValues,
  buildReturnUrl,
  paymentTypeCode,
  processPaymentIntentError,
  sdkConfig,
  sdkPickerType,
} from './lib/intent';

export type { QfpayPaymentData, TransactionUpdate } from './lib/updates';
export {
  applyUpdates,
  extractAmountData,
  extractReference,
  genericPaymentMethodCode,
  paymentStatusForCode,
  pickTransactionData,
} from './lib/updates';

export type {
  ParsedWebhookBody,
  SignatureVerification,
  WebhookAction,
  WebhookDecisionInput,
} from './lib/controller';
export {
  isHandledWebhookEvent,
  parseWebhookBody,
  shouldQueryOnReturn,
  verifySignature,
  webhookAction,
} from './lib/controller';

export type { WalletDialogProps } from './lib/payment-form';
export {
  PAYMENT_ERROR_TITLE,
  paymentErrorMessage,
  prepareInlineFormFlow,
  walletDialogProps,
} from './lib/payment-form';
