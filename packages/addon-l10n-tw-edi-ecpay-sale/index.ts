/**
 * Public Taiwan ECPay e-invoicing sale entry point: the pure, DB-free
 * behavior of Odoo 20's l10n_tw_edi_ecpay_sale (the sale-order carrier
 * computes, the ECPay tab visibility and the sale-to-invoice ECPay value
 * mapping). Implementation is private under lib/ (packages/README.md).
 *
 * The ORM fields, views, translations, manifest loading and the invoice
 * creation stay out of scope; docs/diff/l10n-tw-edi-ecpay-sale.md maps every
 * Odoo item to ported, gap or out of scope.
 */
export { isTwEcpayEnabled } from './lib/company';
export type { TwEcpayCompany } from './lib/company';

export {
  computeSaleOrderCarrierInfo,
  computeSaleOrderIsPrint,
  computeSaleOrderLoveCode,
} from './lib/carrier';
export type {
  SaleCarrierInfoValues,
  SaleOrderCarrierInfoInput,
  SaleOrderIsPrintInput,
  SaleOrderLoveCodeInput,
} from './lib/carrier';

export { computeEcpayTabInvisible } from './lib/tab';
export type { EcpayTabInvisibleInput } from './lib/tab';

export { prepareEcpayInvoice } from './lib/invoice';
export type {
  EcpayInvoiceFields,
  PrepareEcpayInvoiceInput,
  SaleOrderEcpayInvoiceValues,
} from './lib/invoice';
