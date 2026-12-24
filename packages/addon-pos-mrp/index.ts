// Public entry point: pure ports of Odoo 20 pos_mrp's Point of Sale / MRP
// bridges (pos.order.line, pos.order and stock.move). Implementation lives in
// lib/ and is private (packages/README.md). The _bom_find searches, stock
// move and picking recordsets, picking creation, session closing and
// accounting writes are not ported; docs/diff/pos_mrp.md maps every method to
// a status.

export type { BomLineRef, BomRef } from '@odoo/addon-mrp';
export type { UnitOfMeasure } from '@odoo/addon-uom';

export type { KitBomLineView, PosStockMove, StockMovesToConsiderInput } from './lib/pos-order-line';
export {
  selectKitBomLineIds,
  selectKitComponentProductIds,
  selectStockMovesToConsider,
} from './lib/pos-order-line';

export type { KitAngloSaxonPriceInput } from './lib/pos-order';
export { computeKitAngloSaxonPriceUnit, computeQtyPerKit } from './lib/pos-order';

export type { PosLotLineQtyInput } from './lib/stock-move';
export { computeLotLineQty } from './lib/stock-move';
