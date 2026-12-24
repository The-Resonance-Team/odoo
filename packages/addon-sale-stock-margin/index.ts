// Public entry point: pure ports of Odoo 20 sale_stock_margin
// (sale.order.line._compute_purchase_price and its currency-conversion step).
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/sale_stock_margin.md maps every method to ported, gap or out of scope.

export type {
  ConvertToSolCurrencyInput,
  PurchasePriceDecision,
  SaleStockMarginPurchasePriceInput,
  SolCurrencyConversion,
} from './lib/sale-order-line';
export { computeSaleStockMarginPurchasePrice, convertToSolCurrency } from './lib/sale-order-line';
