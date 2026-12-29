// Public entry point: pure ports of Odoo 20 stock_dropshipping. Implementation
// lives in lib/ and is private (packages/README.md). Models, tables, views,
// data, hooks and ORM/DML are not ported; docs/diff/stock_dropshipping.md maps
// every method to ported or out of scope.

export type { Domain, DomainLeaf } from './lib/domain';
export { andDomain, excludeIdDomain, orDomain } from './lib/domain';

export type {
  DropshipPickingRef,
  DropshipPickingSplit,
  PickingDescriptionInput,
  PickingLocations,
} from './lib/picking';
export {
  computeIsDropshipPicking,
  isToExternalLocation,
  selectPickingDescription,
  splitPickingIdsByDropship,
} from './lib/picking';

export type { PickingCounts } from './lib/counts';
export { computePickingCounts } from './lib/counts';

export type {
  DatedMove,
  MoveSequence,
  MultiSaleOrderPickingInput,
  ReferenceVals,
  SaleOrderLineGroup,
  SaleOrderLineRef,
} from './lib/purchase';
export {
  assignMoveSequences,
  getAllowedPickingCodes,
  groupPurchaseLinesBySaleOrder,
  isDropshipPickingType,
  prepareReferenceVals,
  shouldSetDestAddress,
  shouldSplitDropshipPicking,
} from './lib/purchase';

export type {
  CompanyRef,
  DropshipPickingTypeValues,
  DropshipRuleInput,
  DropshipRuleValues,
  DropshipSequenceValues,
  PickingTypeCandidate,
} from './lib/company';
export {
  dropshipPickingTypeValues,
  dropshipRuleValues,
  dropshipSequenceValues,
  missingCompanyIds,
  selectDropshipPickingType,
} from './lib/company';

export type {
  DropshipPurchaseLine,
  IsMtoInput,
  MtoRuleRef,
  PurchaseServiceOrderValues,
  QtyProcurementInput,
} from './lib/sale';
export {
  computeIsMto,
  computeProductUpdatable,
  computeQtyProcurement,
  preparePurchaseServiceOrderValues,
} from './lib/sale';

export type { SaleRuleDomainInput } from './lib/stock';
export {
  DROPSHIP_PICKING_TYPE_CODE,
  addSaleCompanyToRuleDomain,
  computeDefaultLocationDestId,
  computeDefaultLocationSrcId,
  computeOutgoingLotDomain,
  computePickingTypeCodeDomain,
  computeShowPickingType,
  computeShowReturnPickingType,
  computeWarehouseId,
  dropshipCodeOndelete,
  excludeDropshipRouteDomain,
  prependSaleLineMergeGroup,
} from './lib/stock';

export type { DropshipMoveLine, LotPartnerInput, LotPartnerLink } from './lib/move-line';
export { planLotPartnerLinks, selectLotPartner } from './lib/move-line';

export type { DropshipMoveRef } from './lib/valuation';
export { useInventoryValuation } from './lib/valuation';
