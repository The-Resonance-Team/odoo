// Public entry point: pure ports of Odoo 20 mrp_subcontracting_dropshipping.
// Implementation lives in lib/ and is private (packages/README.md).

export type {
  DropshippedMoveInput,
  DropshippedReturnedMoveInput,
  MovePartnerIdInput,
  ResupplyDropshipOfProductionInput,
  SubcontractPathInput,
  ValuationData,
  ValueFromAccountMoveInput,
} from './lib/stock-move';
export {
  getValueFromAccountMove,
  isDropshipped,
  isDropshippedReturned,
  isPurchaseReturn,
  isResupplyDropship,
  isResupplyDropshipOfDropshippedProduction,
  getMovePartnerId,
} from './lib/stock-move';

export type { DropshippedMoveFact, UseInventoryValuationInput } from './lib/account-move-line';
export { useInventoryValuation } from './lib/account-move-line';

export type { ComputeDestAddressIdInput } from './lib/purchase-order';
export {
  computeDefaultLocationDestIdIsSubcontractingLoc,
  computeDestAddressId,
  computePickingTypeWarning,
  getDestinationLocation,
  getFinalLocationRecord,
} from './lib/purchase-order';

export type {} from './lib/stock-picking';
export {
  computeIsDropship,
  getWarehouseForSubcontractMove,
  prepareSubcontractMoValsPickingType,
} from './lib/stock-picking';

export { prepareProcurementPartnerId } from './lib/stock-orderpoint';

export type { DomainTuple } from './lib/stock-rule';
export { makePoGetDomainAddition, preparePurchaseOrderPartnerId } from './lib/stock-rule';

export { getAllowedRouteExclusion } from './lib/stock-replenish-mixin';

export type { WarehouseDropshipFlag } from './lib/stock-warehouse';
export {
  computeDropshipSubcontractorPickTypeActive,
  computeDropshippingRouteActive,
  getGlobalRoutePullRuleDefaults,
  partitionWarehousesForDropshipSubcontractRules,
} from './lib/stock-warehouse';

export type {
  SubcontractingDropshippingPickingTypeVals,
  SubcontractingDropshippingRuleVals,
  SubcontractingDropshippingSequenceVals,
} from './lib/res-company';
export {
  buildSubcontractingDropshippingPickingTypeVals,
  buildSubcontractingDropshippingRuleVals,
  buildSubcontractingDropshippingSequenceVals,
} from './lib/res-company';

export type { SubcontractLocationNode } from './lib/stock-location';
export { hasSingleSubcontractor, isSubcontractLocation } from './lib/stock-location';
