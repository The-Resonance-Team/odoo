/**
 * Public Colombia Point of Sale localization entry point: the pure POS
 * decisions, receipt conditions and invoice values of Odoo 20's
 * `l10n_co_pos`. Implementation is private under lib/ (packages/README.md).
 */
export { isColombianCountry } from './lib/country';
export type { CreditDescriptionVals } from './lib/pos-order';
export { prepareInvoiceValsForCo, waitForPushOrder } from './lib/pos-order';
export type { ReceiptConditions } from './lib/receipt';
export { receiptConditions, showReceiptOrderName } from './lib/receipt';
