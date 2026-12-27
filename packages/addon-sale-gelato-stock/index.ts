// Public entry point: pure port of Odoo 20 sale_gelato_stock
// (sale.order.line stock-rule launch filter for Gelato products).
// Implementation lives in lib/ and is private (packages/README.md).
// The ORM override, super() call, picking creation and Gelato fulfillment flow
// are not ported; docs/diff/sale_gelato_stock.md maps every method.

export type { StockRuleLaunchLine } from './lib/stock-rule-launch';
export {
  isGelatoProductLine,
  selectStockRuleLaunchLines,
} from './lib/stock-rule-launch';
