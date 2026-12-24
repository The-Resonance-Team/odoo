// Public entry point: pure port of Odoo 20 mrp_delivery's stock.move.line
// sale price repartition for kit deliveries. Implementation lives in lib/ and
// is private (packages/README.md). The base stock_delivery compute, recordsets,
// currency records and the ORM stay with the caller; docs/diff/mrp_delivery.md
// maps the method to ported, gap or out of scope.

export type {
  KitSalePriceInput,
  KitSalePricePlan,
  SalePriceMove,
  SalePriceMoveLine,
  SalePriceProduct,
  SalePriceSaleLine,
} from './lib/stock-move-line';
export { computeKitSalePrices } from './lib/stock-move-line';
