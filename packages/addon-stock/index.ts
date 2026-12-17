// Public entry point: pure ports of Odoo 20 stock master data
// (stock.location, stock.warehouse, stock.picking), the stock.move /
// stock.quant computes and the reservation quantity decisions. Implementation
// lives in lib/ and is private (packages/README.md). The reservation state
// machine and writes, valuation, lot/serial creation and ORM/DML are not ported.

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

export type {
  MoveLineQuantity,
  MoveQuantityInput,
  ProductAvailabilityInput,
  QuantityProductUomInput,
} from './lib/stock-move';
export {
  computeMoveQuantity,
  computeProductAvailability,
  computeQuantityProductUom,
} from './lib/stock-move';

export type { QuantAvailableQuantityInput } from './lib/stock-quant';
export {
  computeAvailableQuantity,
  computeInventoryQuantityAutoApply,
  computeInventoryQuantitySet,
} from './lib/stock-quant';

export type {
  AvailableQuant,
  AvailableQuantityInput,
  QuantTracking,
  ReserveQuant,
  ReservedQuantityAllocation,
  ReservedQuantityInput,
} from './lib/stock-reservation-quant';
export { computeReserveQuantity, getAvailableQuantity } from './lib/stock-reservation-quant';

export type {
  AssignDecision,
  AssignMoveInput,
  ReservationOutcome,
  ReservedQuantityGroup,
  ReservedQuantityOutcomeInput,
  ReservedQuantitySummary,
} from './lib/stock-reservation-move';
export {
  classifyReservedQuantity,
  computeAssignDecision,
  summarizeReservedQuantity,
} from './lib/stock-reservation-move';

export { isInSubtree } from './lib/stock-location';
