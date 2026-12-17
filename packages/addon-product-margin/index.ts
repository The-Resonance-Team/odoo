// Public entry point: pure ports of Odoo 20 product_margin computes
// (margin context, invoice-state filters, the per-product margin values and
// the special sum aggregates). Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/product-margin.md maps every method to
// ported, gap or out of scope.

export type {
  InvoiceStateFilters,
  ProductMarginComputeInput,
  ProductMarginContext,
  ProductMarginContextValues,
  ProductMarginQueryRow,
  ProductMarginValues,
} from './lib/product-margin';
export {
  computeMarginContext,
  computeProductMargin,
  insertSpecialAggregates,
  invoiceStateFilters,
  isSpecialSumAggregate,
  SPECIAL_SUM_AGGREGATES,
  sumSpecialAggregate,
} from './lib/product-margin';
