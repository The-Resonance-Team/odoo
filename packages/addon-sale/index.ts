// Public entry point: pure ports of Odoo 20 sale order and sale order line
// computes. Implementation lives in lib/ and is private (packages/README.md).
// Confirmation, invoice creation, delivery and UI onchanges are not ported.

export type {
  SaleOrderAmounts,
  SaleOrderAmountsInput,
  SaleOrderTaxLine,
} from './lib/order-amounts';
export { computeSaleOrderAmounts, computeSaleOrderTaxTotals } from './lib/order-amounts';

export type {
  SaleInvoiceStatus,
  SaleOrderInvoiceLine,
  SaleOrderInvoiceStatusInput,
} from './lib/order-invoice-status';
export { computeSaleOrderInvoiceStatus } from './lib/order-invoice-status';

export type { SaleLineNameInput } from './lib/line-name';
export { computeSaleLineName } from './lib/line-name';

export type { SaleLineProductUomIdInput } from './lib/line-uom';
export { computeSaleLineProductUomId, computeSaleLineProductUomQty } from './lib/line-uom';

export type { SaleLineTaxIdsInput } from './lib/line-taxes';
export { computeSaleLineTaxIds } from './lib/line-taxes';

export type {
  SaleLinePriceUnitInput,
  SaleLinePriceUnitResult,
  SaleLinePricelistItemIdInput,
  SalePricelistRuleInput,
} from './lib/line-pricelist';
export { computeSaleLinePriceUnit, computeSaleLinePricelistItemId } from './lib/line-pricelist';

export type { SaleLineAmounts } from './lib/line-amount';
export { computeSaleLineAmount } from './lib/line-amount';

export type {
  SaleLineBaseInvoiceStatusInput,
  SaleLineQtyToInvoiceInput,
} from './lib/line-invoicing';
export {
  computeSaleLineBaseInvoiceStatus,
  computeSaleLineQtyToInvoice,
} from './lib/line-invoicing';

export type {
  SaleLinkedInvoiceLine,
  SaleLineQtyInvoicedInput,
  SaleLineQtyInvoicedPostedInput,
  SaleLineQtyInvoicedAtDateInput,
} from './lib/line-invoiced-qty';
export {
  computeSaleLineQtyInvoiced,
  computeSaleLineQtyInvoicedPosted,
  computeSaleLineQtyInvoicedAtDate,
} from './lib/line-invoiced-qty';

export type { SaleInvoiceableLine, SaleInvoiceableLinesInput } from './lib/invoiceable-lines';
export { selectSaleInvoiceableLineIds } from './lib/invoiceable-lines';

export type {
  SaleInvoiceDraft,
  SaleInvoiceLinesInput,
  SaleInvoiceSourceLine,
} from './lib/invoice-lines';
export { prepareSaleInvoiceLines } from './lib/invoice-lines';

export type {
  SaleInvoiceHeader,
  SaleInvoiceHeaderInput,
  SaleInvoiceTransaction,
} from './lib/invoice-header';
export { prepareSaleInvoiceHeader } from './lib/invoice-header';

export type { SaleInvoicesInput } from './lib/invoice-grouping';
export { NothingToInvoiceError, prepareSaleInvoices } from './lib/invoice-grouping';

export type {
  SaleInvoiceAmountLine,
  SaleLineUntaxedInvoicedInput,
} from './lib/line-invoiced-amount';
export { computeSaleLineUntaxedInvoiced } from './lib/line-invoiced-amount';

export type { SaleInvoiceTotalLine, SaleLineAmountInvoicedInput } from './lib/line-invoiced-total';
export { computeSaleLineAmountInvoiced } from './lib/line-invoiced-total';

export type { SaleLineAmountToInvoiceInput } from './lib/line-remaining-total';
export { computeSaleLineAmountToInvoice } from './lib/line-remaining-total';

export type { SaleLineAmountAtDateInput } from './lib/line-amount-at-date';
export { computeSaleLineAmountAtDate } from './lib/line-amount-at-date';

export type {
  SaleUntaxedTaxContext,
  SaleUntaxedInvoiceLine,
  SaleLineUntaxedToInvoiceInput,
} from './lib/line-untaxed-remaining';
export { computeSaleLineUntaxedToInvoice } from './lib/line-untaxed-remaining';

export type {
  SaleLineReducedTaxExclInput,
  SaleLineReducedTaxInclInput,
} from './lib/line-reduced-price';
export {
  computeSaleLineReducedTaxExcl,
  computeSaleLineReducedTaxIncl,
} from './lib/line-reduced-price';

export type { SaleLineDiscountInput } from './lib/line-discount';
export { computeSaleLineDiscount } from './lib/line-discount';

export type { SaleComboBasePrice, SaleLineComboItemPriceInput } from './lib/line-combo-price';
export { computeSaleLineComboItemPrice } from './lib/line-combo-price';

export type { SaleLineQtyDeliveredMethodInput } from './lib/line-delivery-method';
export { computeSaleLineQtyDeliveredMethod } from './lib/line-delivery-method';

export type {
  SaleLineAnalyticGroup,
  SaleLineAnalyticDeliveredInput,
} from './lib/line-analytic-delivered';
export { computeSaleLineAnalyticDeliveredQty } from './lib/line-analytic-delivered';

export type {
  SaleDeliveredLine,
  SaleDeliveredInput,
  SaleDeliveredAtDateInput,
  SaleDeliveredState,
} from './lib/line-delivered';
export {
  prepareSaleLineDeliveredQty,
  computeSaleLineQtyDelivered,
  computeSaleLineQtyDeliveredAtDate,
} from './lib/line-delivered';
