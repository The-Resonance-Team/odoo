// Public entry point: pure ports of Odoo 20 account master data
// (account.account and account.journal) and account.move core behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// Posting, state transitions and line-level computes are not ported.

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
  CompanyLockDates,
  LockDateField,
  LockDateViolation,
  UserFiscalLockDateInput,
  ViolatedLockDatesInput,
} from './lib/lock-dates';
export { getViolatedLockDates, getUserFiscalLockDate } from './lib/lock-dates';

export type { FiscalYearEnd } from './lib/sequence-date';

export type {
  AccountType,
  JournalType,
  MoveType,
  PaymentType,
  SequenceNumberReset,
} from './lib/types';
