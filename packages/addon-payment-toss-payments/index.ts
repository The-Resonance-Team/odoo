// Public entry point: pure ports of Odoo 20 payment_toss_payments behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// payment addon, the ORM, HTTP controllers, the Toss Payments SDK and the
// browser stay with the caller; docs/diff/payment_toss_payments.md maps every
// method to ported, gap or out of scope.

export {
  DEFAULT_PAYMENT_METHOD_CODES,
  HANDLED_WEBHOOK_EVENTS,
  PAYMENT_FAILURE_RETURN_ROUTE,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  PAYMENT_SUCCESS_RETURN_ROUTE,
  PROVIDER_CODE,
  SENSITIVE_KEYS,
  SUPPORTED_CURRENCY,
  VERIFICATION_EXEMPT_STATUSES,
  WEBHOOK_ROUTE,
} from './lib/const';

export type { TossPaymentsErrorCode } from './lib/errors';
export { TossPaymentsError } from './lib/errors';

export type { RequestPayload, TossErrorResponse, TossInlineFormValues } from './lib/provider';
export {
  TOSS_API_BASE_URL,
  buildRequestAuth,
  buildRequestHeaders,
  buildRequestUrl,
  checkAvailableCurrencies,
  getDefaultPaymentMethodCodes,
  getInlineFormValues,
  getSupportedCurrencyNames,
  getTossPaymentMethodCode,
  getWebhookUrl,
  parseResponseError,
} from './lib/provider';

export type {
  PaymentUpdatesPlan,
  TossAmountData,
  TossPaymentData,
  TossProcessingInput,
  TossProcessingValues,
} from './lib/transaction';
export {
  extractAmountData,
  extractReference,
  getSpecificProcessingValues,
  planPaymentUpdates,
  resolveReferencePrefix,
} from './lib/transaction';

export type {
  AmountValidationPlan,
  ConfirmPlan,
  FailureReturnPlan,
  ReturnInput,
  ReturnRedirectPlan,
  SuccessReturnPlan,
  WebhookInput,
  WebhookPlan,
  WebhookTransaction,
} from './lib/controller';
export {
  PAYMENT_STATUS_PAGE,
  planFailureReturn,
  planSuccessReturn,
  planWebhookEvent,
} from './lib/controller';

export type {
  PaymentErrorKind,
  TossInlineFormDataset,
  TossPaymentDetails,
  TossPaymentDetailsInput,
} from './lib/frontend';
export {
  buildPaymentDetails,
  classifyPaymentError,
  getPaymentFlow,
  parseInlineFormValues,
  sanitizeKoreanPhoneNumber,
} from './lib/frontend';
