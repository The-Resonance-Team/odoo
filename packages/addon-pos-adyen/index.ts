// Public entry point: pure ports of Odoo 20 pos_adyen behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: Adyen terminal provider selection and POS field/action exposure;
// terminal-identifier uniqueness decision; test/live endpoint selection;
// proxy-request whitelist validation (expected schemas, acquirer-data rules,
// HMAC metadata injection points); capture/adjust payload building; webhook
// notification header validation, transaction-id parsing and HMAC metadata
// extraction/stripping decisions; POS config tip constraint and settings
// compute; order paid capture selection; pure frontend request/response
// decisions (payment/reversal/cancel/status request builders, success match,
// service-id/transaction-id helpers).
//
// Out of scope (runtime/UI/DB-coupled, not ported): HTTP proxy calls to Adyen,
// ORM models/fields/views, bus notifications, webhook controllers as HTTP
// endpoints, the OWL payment terminal interface runtime, assets/tours, and
// Odoo HMAC secret computation. docs/diff/pos-adyen.md maps each method.

export {
  ADYEN_HMAC_SCOPE,
  ADYEN_PROTOCOL_VERSION,
  ADYEN_NOTIFICATION_ROUTE,
  ADYEN_NOTIFICATION_MESSAGE_CATEGORIES,
  ADYEN_POLLING_INTERVAL_MS,
  ADYEN_TENDER_OPTION_ASK_GRATUITY,
  ADYEN_AUTHORISATION_TYPE_PREAUTH,
  ADYEN_ENDPOINT_TEMPLATES,
} from './lib/const';
export type { AdyenOperation, AdyenEnvironment, AdyenEndpoints } from './lib/const';

export {
  getTerminalProviderSelection,
  loadPosDataFields,
  allowedActionsInSelfOrder,
  findTerminalIdentifierConflict,
  getAdyenEndpoint,
  getAdyenEndpoints,
  adyenEnvironment,
} from './lib/payment-method';
export type {
  TerminalProviderSelection,
  AdyenPaymentMethodIdentity,
  TerminalIdentifierConflict,
} from './lib/payment-method';

export {
  UNPREDICTABLE_ADYEN_DATA,
  isValidAdyenRequestData,
  getExpectedMessageHeader,
  getExpectedPaymentRequest,
  getExpectedReversalRequest,
  getValidAcquirerData,
  parseAcquirerData,
  isValidAcquirerData,
  getHmacMessage,
  appendHmacMetadata,
  getAdditionalDataFromParsed,
  getAdditionalDataFromUnparsed,
} from './lib/request';
export type { Unpredictable, ExpectedAdyenValue } from './lib/request';

export {
  shouldClearLatestAdyenResponse,
  classifyProxyAdyenRequest,
  isAllowedProxyAdyenRequest,
  requestKindNeedsHmacMetadata,
  requestNameForKind,
} from './lib/proxy-validation';
export type {
  ProxyOperation,
  ProxyValidationInput,
  ProxyRequestKind,
} from './lib/proxy-validation';

export {
  isValidAdyenNotificationHeader,
  responseNameForCategory,
  parseAdyenTransactionId,
  shouldLogAdyenWebhookFailure,
  isAcceptedNotificationMessageCategory,
} from './lib/notification';
export type { AdyenMessageHeader, ParsedTransactionId } from './lib/notification';

export {
  checkAdyenAskCustomerForTip,
  computePosAdyenAskCustomerForTip,
  getAdyenSaleId,
} from './lib/config';
export type { AdyenTipConfigInput } from './lib/config';

export { selectAdyenPaymentsToCapture } from './lib/order';
export type { AdyenCapturePaymentLine } from './lib/order';

export {
  buildAdyenCommonMessageHeader,
  nextServiceIdFromRandom,
  buildSaleToAcquirerData,
  buildPaymentRequestData,
  buildReversalRequestData,
  buildCancelRequestData,
  buildPaymentStatusRequestData,
  isPaymentSuccessful,
  canMatchAdyenPaymentLine,
  paymentResponseField,
} from './lib/frontend';
export type {
  AdyenMessageHeaderInput,
  PaymentRequestInput,
  ReversalRequestInput,
  CancelRequestInput,
  PaymentStatusRequestInput,
} from './lib/frontend';

export {
  stripHmacFromAdditionalResponse,
  buildCapturePayload,
  getExpectedAdjustData,
  getExpectedCaptureData,
  getExpectedCancelData,
  getExpectedPaymentStatusData,
} from './lib/request.extra';

export type { CaptureInput } from './lib/request.extra';
