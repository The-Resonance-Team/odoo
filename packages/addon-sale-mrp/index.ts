// Public entry point: pure ports of Odoo 20 sale_mrp, the bridge between
// sale_stock and mrp. Implementation lives in lib/ and is private
// (packages/README.md). ORM models, storage fields, views, controllers,
// translations and DML are not ported; docs/diff/sale_mrp.md maps every method.

// mrp.bom kit guard.
export type { BomLockBom, BomLockPlan, BomLockSaleLine, BomLockVals } from './lib/bom-lock';
export { planBomLock, shouldEnsureBomIsFree } from './lib/bom-lock';

// Window actions.
export type { WindowActionPlan } from './lib/actions';
export { planMrpProductionAction, planSaleOrdersAction } from './lib/actions';

// mrp.production sale links.
export type { FinishedMoveRef } from './lib/production-sale';
export {
  computeSaleOrderCount,
  prepareBackorderMoVals,
  selectFinishedMoveIdsForSaleLine,
} from './lib/production-sale';

// sale.order manufacturing order links.
export type { SaleProductionFields } from './lib/sale-order-production';
export {
  computeMrpProductionCount,
  selectFirstLevelProductionIds,
} from './lib/sale-order-production';

// sale.order.line quantities and components.
export type { KitQtyToDeliverInput, LineUomQtyInput } from './lib/sale-line-kit';
export { computeKitQtyToDeliver, computeLineUomQty } from './lib/sale-line-kit';

export type {
  BomComponentInput,
  BomComponentLine,
  ComponentQuantity,
} from './lib/sale-line-components';
export { computeBomComponentQty } from './lib/sale-line-components';

export type { KitProcurementInput, KitProcurementMove } from './lib/sale-line-procurement';
export { computeKitQtyProcurement } from './lib/sale-line-procurement';

export type {
  KitDeliveredBom,
  KitDeliveredMove,
  KitQtyDeliveredInput,
} from './lib/sale-line-delivered';
export { prepareKitQtyDelivered } from './lib/sale-line-delivered';

// Move filters shared by the kit quantity methods.
export type {
  KitDeliveryFilters,
  KitDeliveryMove,
  KitFilterMove,
  KitLocationFacts,
  KitMoveFilters,
} from './lib/kit-moves';
export { classifyKitDeliveryMoves, classifyKitMoves } from './lib/kit-moves';

// The mrp _compute_kit_quantities helper sale_mrp relies on.
export type { KitQuantityInput, KitQuantityLine, KitQuantityMove } from './lib/kit-quantities';
export { computeKitQuantities } from './lib/kit-quantities';

// stock.move extensions.
export type {
  KitPackagingUomInput,
  ProcurementAnalyticInput,
  SourceDocumentInput,
} from './lib/stock-move';
export {
  computeKitPackagingUomId,
  selectProcurementAnalyticDistribution,
  selectSourceDocumentId,
} from './lib/stock-move';

// stock.warehouse.orderpoint and stock.rule extensions.
export type { DraftManufacturingOrder, OrderpointRef } from './lib/stock-orderpoint';
export { addDraftMoQuantityInProgress } from './lib/stock-orderpoint';
export { prepareMoVals } from './lib/stock-rule';

// Portal values.
export type { PortalSaleOrderValues } from './lib/portal';
export { computePortalSaleOrderValues } from './lib/portal';
