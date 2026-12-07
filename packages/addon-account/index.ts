// Public entry point: pure ports of Odoo 20 account master data
// (account.account and account.journal). Implementation lives in lib/ and is
// private (packages/README.md).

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

export type {
  AccountType,
  JournalType,
  MoveType,
  PaymentType,
  SequenceNumberReset,
} from './lib/types';
