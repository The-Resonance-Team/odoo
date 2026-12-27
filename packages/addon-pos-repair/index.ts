// Public entry point: pure ports of Odoo 20 pos_repair
// (sale.order.line repair-line flag/load fields, POS order-line stock-move
// filtering, and the POS store repair quantity override).
// Implementation lives in lib/ and is private (packages/README.md).
// ORM writes, OWL wiring, views, data and the frontend tour are not ported;
// docs/diff/pos_repair.md maps every method to ported, gap or out of scope.

export type { Id, MaybeId } from './lib/types';

export type { RepairLinkedMove } from './lib/sale-order-line';
export {
  POS_REPAIR_SALE_ORDER_LINE_FIELDS,
  computeIsRepairLine,
  saleOrderLinePosLoadFields,
} from './lib/sale-order-line';

export type { PosOrderLineMoveSource } from './lib/stock-picking';
export { filterPosOrderLinesForStockMoves } from './lib/stock-picking';

export { computeConvertedQuantityFromSaleOrderLine } from './lib/pos-store';
