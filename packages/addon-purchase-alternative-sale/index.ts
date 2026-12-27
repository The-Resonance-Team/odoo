// Public entry point: pure port of Odoo 20 purchase_alternative_sale
// behavior. The addon extends the purchase alternative wizard so an
// alternative RFQ line keeps its source sale_line_id link. Implementation lives
// in lib/ and is private (packages/README.md). Wizard UI, ORM/DML and the base
// purchase_alternative addon are not ported; docs/diff/purchase_alternative_sale.md
// maps every method.

export type { AlternativeLineSaleSource } from './lib/alternative-line';
export { applySaleLineToAlternativeLineValue } from './lib/alternative-line';
