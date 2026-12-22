/**
 * Public entry point: pure ports of Odoo 20 `l10n_latam_check` (check
 * decisions and validation, operation ordering, payment warnings and guards,
 * liquidity lines, the payment register and mass transfer wizards, journal
 * payment-method decisions and the chart template fragments). Implementation
 * lives in lib/ and is private (packages/README.md);
 * docs/diff/l10n-latam-check.md maps every Odoo method to ported, gap or out
 * of scope.
 */

export type {
  AccountType,
  CheckIssueState,
  CheckPaymentMethodCode,
  CheckSubtype,
  Domain,
  JournalType,
  MoveState,
  PaymentState,
  PaymentType,
} from './lib/types';

export {
  CHECK_PAYMENT_METHOD_INFORMATION,
  LATAM_CHECK_PAYMENT_METHOD_CODES,
  MOVE_CHECK_PAYMENT_METHOD_CODES,
  NEW_CHECK_PAYMENT_METHOD_CODES,
  defaultOutboundPaymentMethodCodes,
  isLatamCheckPayment,
  latamCheckPaymentMethodCodes,
  paymentMethodInformation,
  reusablePaymentMethods,
} from './lib/payment-methods';
export type {
  DefaultOutboundPaymentMethodsInput,
  PaymentMethodInformation,
} from './lib/payment-methods';

export {
  checkOperationsAction,
  computeCompanyId,
  computeCurrentJournalId,
  computeOnHand,
  getCheckOperations,
  getLastOperation,
  isConfirmedCheckOperation,
} from './lib/check-operations';
export type {
  CheckOperation,
  CheckOperationsAction,
  CheckOperationsActionInput,
} from './lib/check-operations';

export {
  checkUnlinkError,
  cleanIssuerVat,
  computeBankAccountId,
  computeIssueState,
  computeIssuerVat,
  formatCheckNumber,
  minimumCheckAmountError,
  prepareVoidMoveVals,
} from './lib/check-state';
export type {
  CleanIssuerVatInput,
  IssueStateInput,
  PrepareVoidMoveInput,
  VoidMoveLineValues,
  VoidMoveOutstandingLine,
  VoidMoveValues,
} from './lib/check-state';

export {
  checkMoveIdError,
  computeChecksAmount,
  computeDestinationAccountId,
  computePaymentAmountFromChecks,
  isLatamCheckTransfer,
  isOwnCheckOutboundPayment,
  latamCheckSource,
  liquidityAmount,
  postValidationError,
  shouldRelinkChecks,
  shouldRemoveMoveChecks,
  shouldRemoveNewChecks,
  triggerFieldsToSynchronize,
  voidPaymentLineIds,
} from './lib/payment-checks';
export type {
  CheckMoveIdConstraintInput,
  ChecksAmountInput,
  DestinationAccountInput,
  PaymentLineRef,
  RelinkChecksInput,
} from './lib/payment-checks';

export {
  CHECK_AMOUNT_MISMATCH_MESSAGE,
  CHECK_CURRENCY_MISMATCH_MESSAGE,
  blockingWarningMessages,
  checkWarningMessage,
  duplicateCheckWarning,
  formatWarningMessage,
  reconciledChecksError,
} from './lib/payment-warnings';
export type {
  BlockingWarningInput,
  CheckWarningMessageInput,
  IssueStateCheck,
  WarningCheckFacts,
} from './lib/payment-warnings';

export { blockedLaterOperations, laterOperationError } from './lib/payment-undo';
export type {
  BlockedOperation,
  CheckOperationRef,
  CheckWithOperations,
  LaterOperationInput,
  UndoPaymentRef,
} from './lib/payment-undo';

export { prepareMoveLiquidityLines } from './lib/payment-liquidity';
export type {
  LiquidityCheckFacts,
  LiquidityLineValues,
  MoveLiquidityInput,
} from './lib/payment-liquidity';

export {
  computeRegisterCurrencyId,
  createPaymentValsFromWizard,
  registerPaymentError,
} from './lib/payment-register';
export type {
  PaymentValsExtension,
  RegisterCheckValues,
  RegisterPaymentErrorInput,
} from './lib/payment-register';

export {
  checkSourceJournal,
  checkTransferAccounts,
  massTransferDefaultError,
  massTransferDefaultValues,
  massTransferDestinationDomain,
  selectInboundTransferMethodLine,
  selectOutboundTransferMethodLine,
  shouldReconcileTransferLine,
  sourceJournal,
  transferMessageBodies,
  transferPaymentPlan,
} from './lib/mass-transfer';
export type {
  MassTransferDefaultInput,
  MassTransferDefaultResult,
  MethodLineRef,
  SourceCheck,
  SourceJournalResult,
  TransferCompany,
  TransferPaymentInput,
  TransferPaymentPlan,
  TransferPaymentValues,
} from './lib/mass-transfer';

export { journalOutstandingAccountPlan } from './lib/journal';
export type {
  CompanyAccount,
  JournalAccountAssignment,
  JournalOutstandingAccountInput,
  JournalPaymentMethodLine,
} from './lib/journal';

export {
  latamCheckJournalTemplateValues,
  latamCheckOutstandingAccountTemplateValues,
  thirdPartyChecksCountryCodes,
} from './lib/chart-template';
export type {
  ChartAccount,
  ChartJournal,
  ChartPaymentMethodLine,
  LatamCheckJournalTemplateValues,
  LatamCheckOutstandingAccountTemplateValues,
} from './lib/chart-template';

export { isOwnCheckOriginPayment, splitMoveCleanupAction } from './lib/move';
export type { SplitMoveCleanupAction } from './lib/move';
