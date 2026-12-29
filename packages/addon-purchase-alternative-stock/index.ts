// Public entry point: pure ports of Odoo 20 purchase_alternative_stock
// (purchase.order on-time rate percent for the alternative view, and the
// purchase.alternative.create wizard extensions that copy the origin PO's
// picking type/references and link destination moves). Implementation lives in
// lib/ and is private (packages/README.md). ORM, views, stock moves and the
// base purchase_alternative wizard body are not ported; docs/diff/
// purchase_alternative_stock.md maps every method to ported, gap or out of
// scope.

export { computeOnTimeRatePerc } from './lib/on-time-rate';

export {
  applyAlternativeLineMoveDest,
  applyAlternativeStockValues,
} from './lib/alternative-values';
export type {
  AlternativeLineValues,
  AlternativeOrderValues,
  OriginPoStock,
} from './lib/alternative-values';
