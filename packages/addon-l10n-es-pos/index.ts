/**
 * Public Spain Point of Sale localization entry point: the pure POS decisions
 * of Odoo 20's `l10n_es_pos`. Implementation is private under lib/
 * (packages/README.md).
 */
export type { Id } from './lib/types';
export { isSpanishPos, limitedPartnerRows, posDataFields } from './lib/pos-config';
export {
  canBeSimplifiedInvoiced,
  invoiceJournalId,
  invoicePartnerId,
  orderInvoiceName,
  simplifiedInvoiceNumber,
  waitForPushOrder,
} from './lib/pos-order';
export type {
  InvoiceJournalInput,
  InvoicePartnerInput,
  SimplifiedInvoiceAmountInput,
} from './lib/pos-order';
export { posOrderInvoiceType } from './lib/account-move';
export type { PosOrderInvoiceTypeInput } from './lib/account-move';
export {
  shouldDisableInvoicePdf,
  shouldDownloadInvoice,
  simplifiedInvoiceValidationPlan,
  skipAutomaticInvoicing,
} from './lib/payment-validation';
export type {
  InvoicePrintOrder,
  ShouldDownloadInvoiceInput,
  SimplifiedInvoiceValidationInput,
  SimplifiedInvoiceValidationPlan,
  SkipAutomaticInvoicingInput,
} from './lib/payment-validation';
export { receiptExtraData } from './lib/receipt';
