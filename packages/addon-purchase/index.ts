// Public entry point: pure ports of Odoo 20 purchase order and purchase order
// line computes. Implementation lives in lib/ and is private
// (packages/README.md). Receipts, bill creation, the order state machine and
// ORM/DML are not ported.

export type {
  PurchaseOrderAmounts,
  PurchaseOrderAmountsInput,
  PurchaseOrderTaxLine,
} from './lib/order-amounts';
export { computePurchaseOrderAmounts, computePurchaseOrderTaxTotals } from './lib/order-amounts';

export type {
  PurchaseBillMatchedLine,
  PurchaseInvoiceStatus,
  PurchaseOrderInvoiceLine,
  PurchaseOrderInvoiceStatusInput,
} from './lib/order-bill-status';
export {
  computePurchaseOrderBillMatchedRatio,
  computePurchaseOrderInvoiceStatus,
} from './lib/order-bill-status';

export type { PurchaseLineAmounts } from './lib/line-amount';
export {
  computePurchaseLineAmount,
  computePurchaseLinePriceSubtotalToInvoice,
} from './lib/line-amount';

export type { PurchaseLineTaxIdsInput } from './lib/line-taxes';
export { computePurchaseLineTaxIds } from './lib/line-taxes';

export type {
  PurchaseLinePriceUnitProductUomInput,
  PurchaseLineProductUomQtyInput,
} from './lib/line-uom';
export {
  computePurchaseLinePriceUnitProductUom,
  computePurchaseLineProductUomQty,
} from './lib/line-uom';

export type {
  PurchaseLinePriceUnitInput,
  PurchaseLinePriceUnitResult,
  PurchaseSellerInfo,
} from './lib/line-price-unit';
export {
  computePurchaseLinePriceUnit,
  computePurchaseLinePriceUnitDiscounted,
} from './lib/line-price-unit';

export type {
  PurchaseInvoiceLine,
  PurchaseLineQtyInvoicedInput,
  PurchaseLineQtyInvoicedResult,
} from './lib/line-invoice';
export {
  computePurchaseLineQtyInvoiced,
  computePurchaseLineQtyToInvoiceRaw,
} from './lib/line-invoice';
