// Public entry point: pure ports of Odoo 20 repair addon behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// ORM records, stock moves, pickings, invoices, sale orders, views, wizards,
// assets and DML are not ported; docs/diff/repair.md maps every method.

export type {
  RepairAvailabilityState,
  RepairMoveInput,
  RepairOrderInput,
  RepairState,
  RepairValidateButtonStyle,
  SaleOrderGuardResult,
} from './lib/repair';
export {
  MAP_REPAIR_TO_PICKING_LOCATIONS,
  REPAIR_OPERATION_CODE,
  REPAIR_PRIORITY_SELECTION,
  REPAIR_SEARCH_DATE_CATEGORIES,
  REPAIR_STATE_SELECTION,
  canCancelRepair,
  computeCanCreateExtraInvoice,
  computeCanCreateSaleOrInvoice,
  computePartsAvailability,
  computePickingTypeVisible,
  computeProductQtyFromPicking,
  computeReserveVisibility,
  computeSaleOrderValues,
  computeValidateButtonStyle,
  getRepairLocationField,
  guardCreateSaleOrder,
  hasNegativeMoveQty,
  hasUncompleteMoves,
  isRepairEndAllowed,
  needsLotForRepairProduct,
  shouldPickMovesOnEnd,
} from './lib/repair';

export type { RepairLineType } from './lib/stock-move';
export {
  MAP_REPAIR_LINE_TYPE_TO_MOVE_LOCATIONS_FROM_REPAIR,
  REPAIR_LINE_TYPES,
  isRepairConsumingMove,
  repairMoveShowDetailsContext,
  shouldAssignRepairMove,
  shouldSplitRepairMove,
} from './lib/stock-move';

export type {
  RepairPickingTypeCreateInput,
  RepairPickingTypeCreateValues,
  RepairPickingTypeUpdateInput,
  RepairRuleValuesInput,
  RepairSequenceValuesInput,
} from './lib/warehouse';
export {
  buildRepairMtoRuleValues,
  buildRepairPickingTypeCreateValues,
  buildRepairPickingTypeUpdateValues,
  buildRepairSequenceValues,
} from './lib/warehouse';

export {
  REPAIR_SALEABLE_TRACKING_TYPES,
  REPAIR_SERVICE_TRACKING,
  isRepairSaleableTrackingType,
} from './lib/product';
