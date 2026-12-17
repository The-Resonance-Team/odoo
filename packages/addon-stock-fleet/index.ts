// Public entry point: pure ports of Odoo 20 stock_fleet
// (fleet.vehicle.model.category display name with capacities,
// stock.picking.batch dates, docks, driver and capacity percentages,
// stock.picking.type and stock.picking dock and zip behavior, and the
// stock.warehouse picking-type update values). Implementation lives in lib/
// and is private (packages/README.md). Reports, views, data and ORM/DML are
// not ported; docs/diff/stock-fleet.md maps every method to ported, unknown or
// out of scope.

export type { VehicleModelCategoryDisplayInput } from './lib/fleet-vehicle-model';
export { computeVehicleModelCategoryDisplayName } from './lib/fleet-vehicle-model';

export type {
  BatchPickingSequence,
  BatchPickingZip,
  CapacityPercentage,
  CapacityPercentageInput,
  DockIdInput,
  DockMovePlan,
} from './lib/stock-picking-batch';
export {
  computeBatchEndDate,
  computeCapacityPercentage,
  computeDockId,
  computeDriverId,
  computeMergedBatchVals,
  computeVehicleCategoryId,
  orderPickingsOnZip,
  planMovesDestinationToDock,
} from './lib/stock-picking-batch';

export type {
  AutoprintReportAction,
  PickingBatchWritePlan,
  PickingMoveLocation,
  ZipDomain,
} from './lib/stock-picking';
export {
  computeDockIds,
  planAutoprintReportActions,
  planPickingBatchWrite,
  searchZipDomain,
  selectMovesToResetLocation,
} from './lib/stock-picking';

export type { PickingTypeUpdateValues } from './lib/stock-warehouse';
export { computePickingTypeUpdateValues } from './lib/stock-warehouse';
