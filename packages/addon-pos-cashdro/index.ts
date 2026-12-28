// Public entry point: pure ports of Odoo 20 pos_cashdro behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: Cashdro protocol decisions (URL/params/response parsing, operation
// type/state handling, amount conversion, completion resolution) and the
// POS payment method extension fields/selection/loading decisions. The
// OWL frontend, browser fetch/dialog runtime, ORM writes, views, assets and
// SQL neutralization execution are out of scope; docs/diff/pos_cashdro.md
// maps every method.

export type {
  CashdroCompletionResolution,
  CashdroCredentials,
  CashdroOperationPayload,
  CashdroOperationResult,
  CashdroOperationState,
  CashdroResponseEnvelope,
} from './lib/protocol';
export {
  buildAcknowledgeOperationParams,
  buildAskOperationParams,
  buildCancelOperationParams,
  buildCashdroDiagnosticsUrl,
  buildCashdroLogFilename,
  buildCashdroRequestUrl,
  buildStartOperationParams,
  CANCEL_TRANSACTION_TYPE,
  CASHDRO_NETWORK_ERROR_MESSAGE,
  CASHDRO_POLL_DELAY_MS,
  CASHDRO_PROVIDER,
  CASHDRO_REQUEST_TIMEOUT_MS,
  CASHDRO_URL,
  cashdroAmountToPosAmount,
  extractAmountInserted,
  extractExecutingOperationId,
  getCashdroOperationType,
  isActiveCashdroPaymentStatus,
  isOperationFinished,
  OPERATION_STATE,
  parseCashdroResponse,
  PAYMENT_TRANSACTION_TYPE,
  posAmountToCashdroCents,
  REFUND_TRANSACTION_TYPE,
  resolveCashdroCompletion,
  selectCashdroProtocol,
  SUCCESS_RESULT_CODE,
} from './lib/protocol';

export type { CashdroPaymentMethodField, CashdroPaymentMethodValues } from './lib/payment-method';
export {
  CASHDRO_NEUTRALIZE_SQL,
  CASHDRO_PAYMENT_METHOD_FIELDS,
  getCashMachineSelection,
  getLoadedPosDataFields,
} from './lib/payment-method';
