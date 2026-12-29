// Public entry point: pure ports of Odoo 20 `payment_custom` behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/payment_custom.md maps every method to ported, gap or out of scope.

export type { CustomMode } from './lib/const';
export {
  CUSTOM_PROCESS_URL,
  CUSTOM_PROVIDER_CODE,
  CUSTOM_STATE_DONE_KEY,
  CUSTOM_MODES,
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_STATUS_URL,
  SETUP_CUSTOM_MODES,
} from './lib/const';

export type { Domain, DomainTerm } from './lib/provider';
export {
  applyCopyDataValues,
  computePartnerBankId,
  getCustomBankAccountId,
  getDefaultPaymentMethodCodes,
  getProviderDomain,
  getRemovalValues,
  isCustomProviderSetupValid,
} from './lib/provider';

export type {
  CommunicationInput,
  CustomTransactionState,
  QrCodeEligibilityInput,
} from './lib/transaction';
export {
  applyCustomUpdates,
  buildProcessingPayload,
  canBuildCustomQrCode,
  extractAmountData,
  filterTransactionsForReceivedMessage,
  getCommunication,
  getSentMessage,
  getSpecificRenderingValues,
  getStatusMessage,
  isHtmlEmpty,
  requiresPaymentInstructions,
} from './lib/transaction';
