// Public entry point: pure ports of Odoo 20 account master data
// (account.account and account.journal), account.move core behavior and
// account.payment computes. Implementation lives in lib/ and is private
// (packages/README.md). Posting, workflow transitions and reconciliation are
// not ported.

export type {
  AccountCompanyValues,
  AccountCurrencyValues,
  AccountReconcileValues,
  AccountTypeValues,
  CompanyHierarchy,
  JournalConsistencyInput,
  JournalCurrencyValues,
  JournalDefaultAccountValues,
  PaymentMethodLineValues,
  SalesPurchaseJournalInput,
} from './lib/account-account';
export {
  checkAccountCode,
  checkAccountCompanyConsistency,
  checkAccountJournalConsistency,
  checkAccountReconcile,
  checkAccountTypeSalesPurchaseJournal,
} from './lib/account-account';

export type {
  AccountCodeStore,
  AccountCodeValues,
  InverseAccountCodeInput,
  PlaceholderCodeValues,
  PlaceholderCompanyValues,
} from './lib/account-account-code';
export {
  computeAccountCode,
  computeParentIds,
  computePlaceholderCode,
  inverseAccountCode,
} from './lib/account-account-code';

export type {
  BankAccountValues,
  BankJournalValues,
  JournalCodeValues,
  JournalCompanyConsistencyInput,
  JournalCompanyValues,
  JournalDefaultAccountTypeValues,
  MoveCompanyValues,
  SuspenseAccountValues,
} from './lib/account-journal';
export {
  checkBankAccount,
  checkJournalCompanyConsistency,
  checkJournalDefaultAccount,
  computeDefaultAccountType,
  computeJournalCode,
  computeSuspenseAccountId,
} from './lib/account-journal';

export type { AccountingDateValues } from './lib/journal-accounting-date';
export { computeAccountingDate } from './lib/journal-accounting-date';

export type { CalendarDate } from './lib/calendar-date';

export type { AccountingDateInput } from './lib/accounting-date';
export { getAccountingDate } from './lib/accounting-date';

export type { MoveDateInput } from './lib/move-date';
export { computeMoveDate } from './lib/move-date';

export type { MoveNameRecord, MoveNameResult, NamePlaceholderInput } from './lib/move-name';
export { computeMoveNames, computeNamePlaceholder } from './lib/move-name';

export type { MoveCurrencyInput } from './lib/move-currency';
export { computeMoveCurrency } from './lib/move-currency';

export type { MoveAmountInput, MoveAmountTotals, MoveLineAmount } from './lib/move-amount';
export { computeMoveAmounts } from './lib/move-amount';

export type {
  PaymentCompanyInput,
  PaymentJournalCandidate,
  PaymentJournalInput,
  PaymentMethodLineInput,
  PaymentMethodLineRef,
  PaymentNameInput,
  PaymentNameResult,
  PaymentPartnerRef,
} from './lib/account-payment';
export {
  computePaymentCommercialPartnerId,
  computePaymentCompanyId,
  computePaymentJournalId,
  computePaymentMethodLineId,
  computePaymentName,
} from './lib/account-payment';

export type {
  PaymentAmountCompanyCurrencySignedInput,
  PaymentAmountSignedInput,
} from './lib/payment-amount';
export {
  computePaymentAmountCompanyCurrencySigned,
  computePaymentAmountSigned,
} from './lib/payment-amount';

export type { PaymentStateInput, PaymentStateResult } from './lib/payment-state';
export { computePaymentState } from './lib/payment-state';

export type {
  MoveAction,
  MoveAuthorization,
  MoveEditDecision,
  MoveEditInput,
  MoveTransition,
  MoveTransitionInput,
  MoveTransitionRejection,
} from './lib/posting-state';
export { checkMoveEdit, planMoveTransition, reverseMoveType } from './lib/posting-state';

export type {
  CompanyLockDates,
  LockDateField,
  LockDateViolation,
  UserFiscalLockDateInput,
  ViolatedLockDatesInput,
} from './lib/lock-dates';
export { getViolatedLockDates, getUserFiscalLockDate } from './lib/lock-dates';

export type { FiscalYearEnd } from './lib/sequence-date';

export type { MoveLineDisplayType } from './lib/move-line';
export type {
  MoveLineCurrencyInput,
  MoveLineNameLine,
  MoveLineNameMove,
  MoveLineNameOrigin,
  MoveLineNameProduct,
  MoveLineNamesInput,
} from './lib/move-line';
export { computeMoveLineCurrencyId, computeMoveLineNames } from './lib/move-line';

export type {
  MoveLineAccountLine,
  MoveLineAccountMove,
  MoveLineProductAccounts,
} from './lib/move-line-accounts';
export { computeMoveLineAccountIds } from './lib/move-line-accounts';

export type {
  MoveLineAmountCurrencyInput,
  MoveLineBalanceInput,
  MoveLineBalanceRef,
} from './lib/move-line-amounts';
export { computeMoveLineAmountCurrency, computeMoveLineBalance } from './lib/move-line-amounts';

export type {
  MoveLineTotals,
  MoveLineTotalsInput,
  ProductBaseLineInput,
} from './lib/move-line-totals';
export { computeMoveLineTotals, prepareProductBaseLine } from './lib/move-line-totals';

export type {
  LedgerTotal,
  PartnerLedger,
  PartnerLedgerAccountTotal,
  PartnerLedgerEntry,
  PartnerLedgerInput,
  PartnerLedgerLine,
  PartnerLedgerPartnerTotal,
  PartnerLedgerRange,
} from './lib/partner-ledger';
export { computePartnerLedger } from './lib/partner-ledger';

export type {
  MoveLineTaxIdsContext,
  MoveLineTaxIdsLine,
  MoveLineTaxIdsMove,
  MoveLineTaxIdsTax,
} from './lib/tax-ids';
export { computeMoveLineTaxIds } from './lib/tax-ids';

export type {
  MoveLineBaseUpdate,
  MoveLineTaxLine,
  MoveLineTaxLinesOptions,
  MoveLineTaxLinesResult,
} from './lib/tax-lines';
export { computeMoveLineTaxLines } from './lib/tax-lines';

export type { MoveTaxTotalsInput, MoveTaxTotalsSummary } from './lib/tax-totals';
export { computeMoveTaxTotals } from './lib/tax-totals';

export type {
  AccountReportAmounts,
  AccountReportInput,
  AccountReportKind,
  AccountReportLine,
  AccountReportMoveLine,
  AccountReportPeriod,
  AccountReportPeriodResult,
  AccountReportResult,
  AccountReportSection,
} from './lib/account-reports';
export { computeAccountReport } from './lib/account-reports';

export type {
  AccountType,
  JournalType,
  MoveState,
  MoveType,
  PaymentState,
  PaymentType,
  SequenceNumberReset,
} from './lib/types';
