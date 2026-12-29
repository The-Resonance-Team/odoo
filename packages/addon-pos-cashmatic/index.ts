// Public entry point: pure ports of Odoo 20 pos_cashmatic behavior (Cashmatic
// cash machine payment method config, request/response decisions, amount
// conversion and POS payment-flow decisions). Implementation lives in lib/ and
// is private (packages/README.md). The HTTP client, OWL service/component
// wiring, dialogs, currency formatting and ORM/view plumbing are not ported;
// docs/diff/pos_cashmatic.md maps every method to ported, gap or out of scope.

export type {
  CashmaticActiveTransaction,
  CashmaticLastTransaction,
  CashmaticMachineSelection,
  CashmaticOperation,
  CashmaticPaymentKind,
  CashmaticPaymentLine,
  CashmaticPollDecision,
  CashmaticPosDataField,
  CashmaticResponse,
} from './lib/cashmatic';

export {
  CASHMATIC_ACTIONABLE_PAYMENT_STATUSES,
  CASHMATIC_DEVICE_UNREACHABLE_MESSAGE,
  CASHMATIC_ERROR_TITLE,
  CASHMATIC_PAYMENT_PROVIDER,
  CASHMATIC_PAYMENT_PROVIDER_LABEL,
  CASHMATIC_POLL_DELAY_MS,
  CASHMATIC_POS_DATA_FIELDS,
  CENTS_PER_UNIT,
  HTTP_PORT,
  HTTPS_PORT,
  POST_REQUESTS,
  buildCashmaticUrl,
  cashmaticCancellationFailedMessage,
  cashmaticDispenseErrorMessage,
  cashmaticErrorMessageForTransport,
  cashmaticHttpError,
  cashmaticMachineSelection,
  cashmaticPaymentFailedMessage,
  cashmaticPaymentKind,
  cashmaticPaymentOperation,
  cashmaticPosDataFields,
  cashmaticRequestAmount,
  cashmaticResponseErrorMessage,
  cashmaticTokenFromResponse,
  decideCashmaticPoll,
  findActionableCashmaticPaymentLine,
  fromCashmaticCents,
  isActionableCashmaticPaymentLine,
  isCashmaticAuthFailureStatus,
  isCashmaticTimeoutErrorName,
  shouldReportNotDispensed,
  toCashmaticCents,
} from './lib/cashmatic';
