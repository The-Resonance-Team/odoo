/**
 * Public Ecuador sale localization entry point: pure ports of Odoo 20
 * l10n_ec_sale. Implementation is private under lib/ (packages/README.md).
 */
export {
  firstSriPayment,
  fiscalCountryCodes,
  sriPaymentXmlidForPaymentMethodCode,
} from './lib/sri-payment';
export type { SriPaymentRow } from './lib/sri-payment';
export {
  invoiceSriPaymentFromTransactions,
  prepareInvoiceSriPaymentValues,
} from './lib/sale-order';
export type { InvoiceSriPaymentValues } from './lib/sale-order';
export { filterPortalPaymentMethods } from './lib/portal';
export type { PortalPaymentMethod } from './lib/portal';
export type { SriPaymentId } from './lib/types';
