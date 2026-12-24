// Public entry point: pure ports of Odoo 20 payment_authorize behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// models, controllers, views, assets, data files, HTTP calls and DML are not
// ported; docs/diff/payment_authorize.md maps every method to ported, gap or
// out of scope.

export type { PaymentAuthorizeErrorCode } from './lib/errors';
export { PaymentAuthorizeError } from './lib/errors';

export type { TransactionStatusGroup } from './lib/config';
export {
  DEFAULT_PAYMENT_METHOD_CODES,
  HANDLED_WEBHOOK_EVENTS,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_REQUEST_ROUTE,
  TRANSACTION_STATUS_MAPPING,
  WEBHOOK_EVENT_TYPE_MAPPING,
  WEBHOOK_ROUTE,
  resolvePaymentMethodCode,
  transactionStatusGroup,
} from './lib/config';

export { formatAmount, roundAmount } from './lib/amount';

export type {
  ApiCall,
  ApiError,
  AuthorizeCredentials,
  CreateCustomerProfileInput,
  CustomerProfileIds,
  CustomerProfileValues,
  FormattedApiResponse,
  JsonObject,
} from './lib/api';
export {
  AUTHENTICATE_TEST_CALL,
  AUTH_ERROR_STATUS,
  AUTHORIZE_API_URLS,
  MERCHANT_DETAILS_CALL,
  TRANSACTION_DETAILS_ERROR_MESSAGE,
  apiCall,
  authorizeApiUrl,
  buildApiRequest,
  buildMerchantCustomerId,
  createCustomerProfileCall,
  customerProfileIds,
  customerProfileValues,
  deleteCustomerProfileCall,
  extractApiError,
  formatApiResponse,
  getCustomerPaymentProfileCall,
  paymentProfileDetails,
  redactApiCall,
  requestTransactionDetails,
  transactionDetailsCall,
} from './lib/api';

export type {
  AuthorizeApiPlan,
  AuthorizeTokenLike,
  AuthorizeTransactionLike,
  AuthorizeTransactionOperation,
  TransactionPaymentData,
} from './lib/transaction-request';
export {
  applyAuthorizeResponse,
  authorizeTransactionOperation,
  buildTransactionData,
  buildTransactionRequestData,
  planAuthorizeTransaction,
  planCapture,
  planRefund,
  planVoid,
  refundPaymentData,
  splitPartnerName,
} from './lib/transaction-request';

export type {
  ApplyUpdateAction,
  ApplyUpdatesInput,
  ApplyUpdatesPlan,
  AuthorizeTokenValues,
  RefundOutcome,
} from './lib/transaction-state';
export {
  extractAmountData,
  extractReference,
  extractTokenValues,
  planApplyUpdates,
  planRefundOutcome,
  specificProcessingValues,
} from './lib/transaction-state';

export type {
  FeatureSupportFields,
  InlineFormValues,
  MerchantDetailsPlan,
  MerchantDetailsValues,
  WebhookPayload,
} from './lib/provider';
export {
  AUTHORIZE_PROVIDER_CODE,
  AUTHORIZE_VALIDATION_AMOUNT,
  REST_API_BASE_URLS,
  authenticationErrorMessage,
  buildWebhookPayload,
  checkSingleCurrency,
  defaultPaymentMethodCodes,
  featureSupportFields,
  inlineFormValuesJson,
  joinWebhookUrl,
  merchantDetailsErrorMessage,
  merchantDetailsValues,
  planMerchantDetailsUpdate,
  restApiBaseUrl,
  restRequestAuth,
  validationAmount,
  webhookIdFromResponse,
  webhookName,
} from './lib/provider';

export type { PaymentRequestPlan, WebhookSignatureCheck, WebhookSigner } from './lib/controller';
export {
  assertWebhookSignature,
  checkWebhookSignature,
  constantTimeEqual,
  parseWebhookSignatureHeader,
  planPaymentRequest,
  shouldHandleWebhook,
  webhookPaymentData,
} from './lib/controller';

export type {
  AcceptInputValues,
  AcceptResponsePlan,
  InlineFormPlan,
  InlineInputName,
  PaymentProcessingValues,
} from './lib/payment-form';
export {
  ACCEPT_JS_URLS,
  BANK_INLINE_INPUTS,
  CARD_INLINE_INPUTS,
  acceptDispatchData,
  acceptJsUrl,
  acceptPaymentDetails,
  formatAcceptJsErrors,
  inlineFormInputNames,
  planAcceptResponse,
  planInlineForm,
  requiresInlineValidation,
} from './lib/payment-form';
