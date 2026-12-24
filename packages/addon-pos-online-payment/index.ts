// Public entry point: pure ports of Odoo 20 pos_online_payment (POS online
// payment validation, unpaid amounts, payment method decisions, portal
// routing and the POS front-end decision helpers). Implementation lives in
// lib/ and is private (packages/README.md). docs/diff/pos_online_payment.md
// maps every method to ported, gap or out of scope.

export { PosOnlinePaymentError } from './lib/errors';
export type { PosOnlinePaymentErrorCode } from './lib/errors';

export { posOrderAction } from './lib/actions';
export type { PosOrderAction } from './lib/actions';

export {
  NON_ONLINE_PAYMENT_WITH_ONLINE_ACCOUNTING_PAYMENT,
  ONLINE_PAYMENT_ESSENTIAL_DATA,
  ONLINE_PAYMENT_ESSENTIAL_FIELDS,
  ONLINE_PAYMENT_WITHOUT_ACCOUNTING_PAYMENT,
  planPosPaymentMethodIdCheck,
  validatePosPaymentCreation,
  validatePosPaymentWrite,
} from './lib/pos-payment';
export type {
  PosPaymentCreateContext,
  PosPaymentCreateValues,
  PosPaymentMethodIdCheckInput,
  PosPaymentMethodIdCheckPlan,
  PosPaymentWriteTarget,
} from './lib/pos-payment';

export {
  checkNextOnlinePaymentAmount,
  filterDraftOrderPaymentCommands,
  getAmountUnpaid,
  getAndSetOnlinePaymentsData,
  getCheckedNextOnlinePaymentAmount,
  onlinePaymentLinesToCleanDomain,
  shouldFilterDraftOrderPayments,
} from './lib/pos-order';
export type {
  AmountUnpaidInput,
  OnlinePaymentSummary,
  OnlinePaymentsDataInput,
  OnlinePaymentsDataResult,
  PosCommand,
} from './lib/pos-order';

export {
  computeHasAnOnlinePaymentProvider,
  CUSTOMER_REQUIRED_PROVIDER_CODES,
  duplicateOnlinePaymentMessage,
  filterOnlinePaymentProvidersForConfig,
  findDuplicateOnlinePaymentConfigs,
  getOnlinePaymentProviders,
  isCustomerRequiredForOnlinePayment,
  ONLINE_PAYMENT_METHOD_TYPE,
  ONLINE_PAYMENT_TYPE_SELECTION,
  PROVIDER_CURRENCY_ERROR,
} from './lib/pos-payment-method';
export type {
  OnlinePaymentMethodLink,
  OnlinePaymentProvider,
  OnlinePaymentProvidersInput,
  PosConfigOnlinePaymentMethods,
} from './lib/pos-payment-method';

export {
  buildOnlinePaymentTransferMove,
  forceOnlinePaymentValues,
  getProviderSelection,
  ONLINE_PAYMENT_DISABLED_FIELDS,
  ONLINE_PAYMENT_METHOD_NAME,
  ONLINE_PAYMENT_METHOD_SEQUENCE,
  onlinePaymentMethodDefaults,
  onlinePaymentTransferReference,
  onlinePaymentTransferTotal,
  paymentMethodTypeAfterTypeChange,
  planOnlinePaymentMethod,
  shouldUseOnlineTransfer,
} from './lib/pos-payment-values';
export type {
  OnlinePaymentMethodDefaults,
  OnlinePaymentMethodPlan,
  OnlinePaymentTransferLine,
  OnlinePaymentTransferMove,
  OnlinePaymentTransferMoveInput,
} from './lib/pos-payment-values';

export {
  checkOnlinePaymentMethods,
  firstOnlinePaymentMethod,
  NO_ONLINE_PAYMENT_PROVIDER,
  TOO_MANY_ONLINE_PAYMENT_METHODS,
} from './lib/pos-config';
export type { PosConfigOnlinePaymentCheck, PosConfigOnlinePaymentMethod } from './lib/pos-config';

export {
  buildPosOnlinePaymentValues,
  buildTransactionPaymentUpdateValues,
  computeReferencePrefix,
  isNonPositiveOnlinePaymentAmount,
  missingOnlinePaymentMessage,
  missingOnlinePaymentMethodMessage,
  negativeOnlinePaymentAmountMessage,
  onlinePaymentsNotification,
  shouldProcessPosOnlinePayment,
  shouldProcessSavedOrder,
} from './lib/payment-transaction';
export type {
  PosOnlinePaymentProcessInput,
  PosOnlinePaymentValuesInput,
} from './lib/payment-transaction';

export {
  decidePayPage,
  effectiveExitRoute,
  getAmountToPay,
  intersectAllowedProviders,
  isValidAmount,
  landingRoute,
  newUrlParams,
  NO_ONLINE_PAYMENT_METHOD,
  ORDER_CANCELLED,
  orderAccessError,
  payRoute,
  SESSION_NOT_OPENED,
  sessionOpenError,
  urlEncodeParams,
} from './lib/payment-portal';
export type { AmountToPayInput, PayPageDecision } from './lib/payment-portal';

export {
  AMOUNT_CHANGED,
  checkOnlinePaymentTransaction,
  confirmationMatchesOrder,
  confirmationState,
  confirmationTransactionValues,
  initialPayConfirmationContext,
  INVALID_CURRENCY,
  INVALID_FLOW,
  INVALID_PROVIDER,
  INVALID_TOKEN,
  NOTHING_TO_PAY,
  PARTNER_MISMATCH,
  PAYMENT_ALREADY_PROCESSING,
  PAYMENT_FLOWS,
  PAYMENT_OPTION_REQUIRED,
  prepareTransactionKwargs,
  TOKENIZATION_NOT_AVAILABLE,
  TRANSACTION_ALLOWED_EXTRA_KEYS,
  transactionLandingRoute,
  VALIDATION_PAYMENT_NOT_ALLOWED,
} from './lib/payment-portal-transaction';
export type {
  OnlinePaymentErrorResponse,
  OnlinePaymentTransactionCheck,
  OnlinePaymentTransactionRequest,
  PayConfirmationContext,
  TransactionKwargsContext,
} from './lib/payment-portal-transaction';

export {
  paymentStatusTemplateXmlid,
  POS_PAYMENT_STATUS_TEMPLATE,
  updatePaymentStatusValues,
} from './lib/payment-status';
export type { PosPaymentStatusValuesInput } from './lib/payment-status';

export {
  canBeAdjusted,
  canDeletePaymentLine,
  filterSerializedPaymentCommands,
  isCustomerRequired,
  ONLINE_PAYMENT_TYPE,
  paymentCurrency,
  paymentsRequireCustomer,
  unsyncedOnlinePaymentUuids,
} from './lib/pos-models';
export type { PosPaymentLineLike } from './lib/pos-models';

export {
  buildCustomerDisplayPayload,
  configPaymentMethods,
  remainingDwellMs,
  shouldUpdateSelectedPaymentLine,
} from './lib/payment-screen';

export { planOnlinePaymentsSync, shouldSyncOrderBeforeValidation } from './lib/pos-store';
export type {
  OnlinePaymentServerData,
  OnlinePaymentServerLine,
  OnlinePaymentsSyncPlan,
  PosStoreOrder,
  PosStorePaymentLine,
  ValidationSyncInput,
} from './lib/pos-store';

export {
  checkRemainingOnlinePaymentLines,
  decideAfterPaidOrderSaved,
  getRemainingOnlinePaymentLines,
  INVALID_ONLINE_PAYMENT_TITLE,
  INVALID_ONLINE_PAYMENTS_TITLE,
  invalidOnlinePaymentBody,
  invalidOnlinePaymentsBody,
  onlinePaymentsRequireCustomerEmail,
} from './lib/order-validation';
export type {
  AfterPaidOrderSavedDecision,
  RemainingOnlinePaymentCheck,
  ValidationPaymentLine,
} from './lib/order-validation';
