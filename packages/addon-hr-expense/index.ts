// Public entry point: pure ports of Odoo 20 hr.expense record computes.
// Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, checks, state actions, move/payment values, mail alias import,
// attachment storage and DML are not ported; docs/diff/hr-expense.md maps
// every method.

export type {
  CurrencyIdValues,
  CurrencyRateResult,
  CurrencyRateValues,
  DefaultCurrencyRateValues,
  IsMultipleCurrencyValues,
} from './lib/currency';
export {
  computeCurrencyId,
  computeCurrencyRate,
  computeIsMultipleCurrency,
  getDefaultCurrencyRate,
} from './lib/currency';

export type { ExpenseTaxValues } from './lib/taxes';
export { computeExpenseTaxDetails, prepareExpenseBaseLine } from './lib/taxes';

export type {
  PriceUnitValues,
  TaxAmountCurrencyResult,
  TaxAmountCurrencyValues,
  TaxAmountResult,
  TaxAmountValues,
  TotalAmountCurrencyValues,
  TotalAmountUnchanged,
  TotalAmountValues,
} from './lib/amounts';
export {
  computePriceUnit,
  computeTaxAmount,
  computeTaxAmountCurrency,
  computeTotalAmount,
  computeTotalAmountCurrency,
} from './lib/amounts';

export type { ExpenseMoveState, StateValues } from './lib/state';
export { computeState } from './lib/state';

export type {
  DefaultResponsibleValues,
  EmployeeIdResult,
  EmployeeIdValues,
  EmployeeIdsUnderUserValues,
  ExpenseManagerRef,
  FromEmployeeResult,
  FromEmployeeValues,
  IsOwnExpenseValues,
} from './lib/employee';
export {
  computeEmployeeId,
  computeFromEmployeeId,
  computeIsOwnExpense,
  getDefaultResponsibleForApproval,
  getEmployeeIdsUnderUser,
  getExpenseManagerIds,
} from './lib/employee';

export type {
  CanEditAccountValues,
  CanResetValues,
  CannotApproveReason,
  CannotApproveValues,
  ExpenseUserGroups,
  IsEditableValues,
} from './lib/rights';
export {
  computeCanApprove,
  computeCanEditAccount,
  computeCanReset,
  computeIsEditable,
  getCannotApproveReason,
} from './lib/rights';

export type {
  AccountIdValues,
  AnalyticDistributionValues,
  FromProductResult,
  FromProductValues,
  ProductTaxRef,
  TaxIdsValues,
} from './lib/product';
export {
  computeAccountId,
  computeAnalyticDistribution,
  computeFromProduct,
  computeTaxIds,
  computeUomId,
} from './lib/product';

export type {
  DefaultJournalValues,
  JournalIdValues,
  SelectablePaymentMethodLineValues,
} from './lib/payment';
export {
  computeJournalId,
  computePaymentMethodLineId,
  computeSelectablePaymentMethodLineIds,
  getDefaultJournalId,
} from './lib/payment';

export type {
  DuplicateExpenseRow,
  DuplicateExpenseValues,
  NbAttachmentValues,
  SameReceiptExpense,
  SameReceiptValues,
  SplitExpenseCountValues,
} from './lib/grouping';
export {
  computeDuplicateExpenseIds,
  computeNbAttachment,
  computeSameReceiptExpenseIds,
  computeSplitExpenseCount,
} from './lib/grouping';

export type {
  ExceedingJobPositionLimitValues,
  HasJobPositionLimitValues,
  JobPositionLimitAmountCurrencyValues,
  JobPositionLimitAmountValues,
  JobPositionLimitLine,
  JobPositionLimitValues,
} from './lib/job-limit';
export {
  computeExpenseJobPositionLimitAmount,
  computeExpenseJobPositionLimitAmountCurrency,
  computeHasExpenseJobPositionLimit,
  computeIsExpenseExceedingJobPositionLimit,
  getExpenseJobPositionLimit,
} from './lib/job-limit';

export type {
  O2oPaymentErrorCode,
  O2oPaymentValues,
  RequiredFieldsErrorCode,
  RequiredFieldsValues,
} from './lib/checks';
export { checkO2oPayment, checkRequiredFields } from './lib/checks';

export type {
  ApprovalState,
  CreateMoveErrorCode,
  CreateMoveExpense,
  DoApproveExpense,
  DoApproveResult,
  DoApproveValues,
  DoRefuseErrorCode,
  DoRefuseResult,
  DoResetApprovalResult,
  RefuseMove,
  ResetApprovalCheckValues,
  ResetApprovalErrorCode,
} from './lib/approval';
export {
  checkCanApprove,
  checkCanCreateMove,
  checkCanRefuse,
  checkCanResetApproval,
  doApprove,
  doRefuse,
  doResetApproval,
} from './lib/approval';

export type {
  ApproveDuplicate,
  ApprovePlan,
  ApproveValues,
  RefuseExpense,
  RefusePlan,
  SubmitErrorCode,
  SubmitExpense,
  SubmitManagerAssignment,
  SubmitPlan,
  SubmitValues,
} from './lib/actions';
export { computePaymentPartnerBankId, planApprove, planRefuse, planSubmit } from './lib/actions';

export type {
  CapReimbursementErrorCode,
  CapReimbursementPlan,
  CapReimbursementValues,
  ResetMove,
  ResetPlan,
  ResetValues,
} from './lib/state-actions';
export { planCapReimbursement, planReset } from './lib/state-actions';

export type { SplitExpenseValues, SplitValuesInput } from './lib/split';
export { getSplitValues } from './lib/split';
