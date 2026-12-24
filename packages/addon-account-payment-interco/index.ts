// Public entry point: pure ports of Odoo 20 account_payment_interco.
//
// The addon's Python decides which invoices wait for an intercompany payment,
// what was actually paid, how much of the invoice to settle, and the values of
// the clearing and settlement entries. Recordsets, ORM writes, posting,
// reconciliation, views and translations stay with the caller. Implementation
// lives in lib/ and is private (packages/README.md);
// docs/diff/account_payment_interco.md maps every method to ported, gap or out
// of scope.

export { isIntercoMove, selectClearingPaymentIds } from './lib/interco-filter';
export type {
  IntercoCompanyFacts,
  IntercoMoveFacts,
  IntercoPaymentFacts,
  PaymentTransactionFacts,
} from './lib/interco-filter';

export {
  isInboundMoveType,
  isInvoiceMoveType,
  isOutboundMoveType,
  isPurchaseDocumentType,
  isSaleDocumentType,
} from './lib/move-types';

export { categorizePaymentLines } from './lib/payment-lines';
export type { CategorizedPaymentLines, PaymentLineFacts } from './lib/payment-lines';

export {
  computeClearingAmounts,
  computeIntercoPaidTotal,
  computeSettlementBalance,
  selectOtherIntercoAccount,
  selectSelfIntercoAccount,
  summarizeInvoiceLines,
} from './lib/interco-clearing';
export type {
  ClearingAmounts,
  IntercoClearingPayment,
  IntercoConversionContext,
  InvoiceLineFacts,
  InvoiceLinesSummary,
  PaymentLineAmounts,
  SettlementBalanceInput,
} from './lib/interco-clearing';

export {
  buildIntercoLabel,
  buildPaymentClearingEntry,
  buildSettlementEntry,
  buildSettlementRef,
} from './lib/interco-entries';
export type {
  IntercoEntry,
  IntercoEntryLine,
  PaymentClearingEntryInput,
  SettlementEntryInput,
} from './lib/interco-entries';

export {
  INTERCO_COMPANY_FIELDS,
  INTERCO_SETTING_FIELDS,
  isValidIntercoAccount,
  isValidIntercoClearingJournal,
} from './lib/company-settings';
export type { FieldDomain, IntercoCompanyField, IntercoSettingField } from './lib/company-settings';
