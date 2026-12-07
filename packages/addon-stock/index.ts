// Public entry point: pure ports of Odoo 20 stock master-data behavior
// (stock.location, stock.warehouse and stock.picking computes).
// Implementation lives in lib/ and is private (packages/README.md).

export type {
  CompleteNameInput,
  LocationTreeNode,
  PickingTypeRef,
  PutawayFallbackInput,
  PutawayProductRef,
  PutawayRuleFields,
  PutawayRuleSelectionInput,
  ReplenishLocationRecord,
  WarehouseIdInput,
  WarehouseViewLocation,
} from './lib/stock-location';
export {
  computeChildInternalLocationIds,
  computeCompleteName,
  computeReplenishLocation,
  computeWarehouseId,
  findReplenishLocationConflict,
  findScrapLocationConflict,
  resolvePutawayFallback,
  selectPutawayRules,
} from './lib/stock-location';

export type {
  DeliveryResupplyInput,
  DeliveryResupplyResult,
  MultiwarehouseGroupActions,
  MultiwarehouseGroupInput,
  StockRuleFields,
} from './lib/stock-warehouse';
export {
  checkDeliveryResupply,
  checkMultiwarehouseGroup,
  selectReceptionResupplyRuleIds,
} from './lib/stock-warehouse';

export type {
  AvailabilityMove,
  AvailabilityPicking,
  HasTrackingMove,
  MoveState,
  PickingState,
  PickingStateInput,
  ProductsAvailabilityInput,
  ProductsAvailabilityResult,
  ProductsAvailabilityState,
  ScheduledDateInput,
  StateMove,
} from './lib/stock-picking';
export {
  computeHasTracking,
  computeMoveType,
  computePickingState,
  computeProductsAvailability,
  computeScheduledDate,
  getRelevantStateAmongMoves,
  shouldBypassReservation,
} from './lib/stock-picking';
