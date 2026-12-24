// Public entry point: pure ports of Odoo 20 mrp_subcontracting behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// The ORM models, stored fields, views, assets, translations, controllers and
// the database-backed workflows are not ported; docs/diff/mrp_subcontracting.md
// maps every method to ported, gap or out of scope.
export type { OdooDomain, OdooDomainLeaf } from './lib/domain';
export type {
  SubcontractBomCandidate,
  SubcontractBomDeleteValues,
  SubcontractBomFindCriteria,
  SubcontractingBomCheckInput,
} from './lib/subcontract-bom';
export {
  SUBCONTRACT_BOM_TYPE,
  checkSubcontractingNoOperation,
  findSubcontractBom,
  matchesSubcontractBom,
  subcontractBomTypeOnDelete,
} from './lib/subcontract-bom';
export type {
  PartnerIsSubcontractorInput,
  SubcontractorBomRef,
  SubcontractorGroup,
  SupplierSubcontractorInput,
} from './lib/subcontract-partner';
export {
  collectPartnerLinkedIds,
  filterSellersForSubcontractors,
  isSubcontractor,
  isSubcontractorSupplier,
  searchIsSubcontractorDomain,
} from './lib/subcontract-partner';
export type {
  PortalProductionWriteInput,
  SplitSubcontractingInput,
  SplitSubcontractingPlan,
  SubcontractDateStartProduction,
} from './lib/subcontract-production';
export {
  PORTAL_WRITEABLE_FIELDS,
  canMergeProductions,
  checkPortalProductionWrite,
  computeBomProductIds,
  hasWorkorders,
  markDoneContext,
  planSplitSubcontracting,
  planSubcontractDateStart,
  shouldPostponeDateFinished,
  shouldPropagateSubcontractQty,
  shouldSyncSubcontractReceipt,
} from './lib/subcontract-production';
export type {
  SubcontractingLocationCheckInput,
  SubcontractingLocationError,
} from './lib/subcontract-location';
export {
  checkSubcontractingLocation,
  isSubcontractLocation,
  shouldCheckPutawayWithSudo,
} from './lib/subcontract-location';
export { searchIsSubcontractQuantDomain } from './lib/subcontract-quant';
export type { StockMovePartnerInput } from './lib/subcontract-rule';
export {
  filterMovesToAssign,
  getStockMovePartnerId,
  pushPrepareMoveCopyValues,
} from './lib/subcontract-rule';
export type {
  LotSequence,
  PlannedSerialLot,
  SerialLotPlan,
  SerialLotPlanInput,
  SerialLotRef,
} from './lib/subcontract-misc';
export {
  checkUnbuildAllowed,
  needQuantityPropagation,
  planSerialLots,
  shouldApplySerialNumbers,
  splitSerialNumbers,
} from './lib/subcontract-misc';
export type {
  CancelPlanMove,
  CopyLocationInput,
  DatePropagationMove,
  DatePropagationPlan,
  OrigProductionRef,
  RawMovePartnerInput,
  ShowInfo,
  ShowInfoInput,
  SubcontractingDetailsVisibilityInput,
  SubcontractReturnInput,
  SubcontractorAccessInput,
} from './lib/subcontract-move';
export {
  canCreateLot,
  checkSubcontractorMoveState,
  computeIsQuantityDoneEditable,
  computeShowInfo,
  copyLocationId,
  generateSerialNumbersContext,
  getRawMovePartnerId,
  isShowSubcontractingDetailsVisible,
  isSubcontractReturn,
  planCancelSubcontractProductions,
  planDatePropagation,
  shouldBypassReservation,
  shouldClearProductionAssignationDomain,
  shouldCountForQuantityReceived,
  shouldUseProductionOrigin,
} from './lib/subcontract-move';
export type {
  ConfirmationCtxInput,
  IsSubcontractPickingInput,
  LocationDestInput,
  MoveTrackingRef,
  PrepareSubcontractMoValsInput,
  ProductionDoneDatesInput,
  ReturnMoveDefaults,
  ReturnMoveDefaultsInput,
  ReturnPickingDefaultsInput,
  SubcontractDetailsActionPlan,
  SubcontractMoVals,
  WarehousePickInput,
} from './lib/subcontract-picking';
export {
  anySubcontractMoveShowsDetails,
  computeSubcontractLocationDest,
  getSubcontractMoConfirmationCtx,
  isSubcontractPicking,
  pickWarehouse,
  planSubcontractDetailsAction,
  prepareReturnMoveDefaults,
  prepareReturnPickingDefaults,
  prepareSubcontractMoVals,
  productionMoveDate,
  shouldHideLotsText,
} from './lib/subcontract-picking';
export type {
  SubcontractProduceDetail,
  SubcontractProduceGroup,
  SubcontractProducePlan,
  SubcontractProduceSplit,
} from './lib/subcontract-produce';
export { planSubcontractProduce } from './lib/subcontract-produce';
export type {
  SubcontractGlobalRuleEntry,
  SubcontractGlobalRules,
  SubcontractGlobalRulesInput,
  SubcontractRouteValues,
  SubcontractRouteValuesInput,
  SubcontractRouting,
  SubcontractRoutingInput,
  SubcontractStockRuleValues,
} from './lib/subcontract-warehouse';
export {
  getSubcontractGlobalRules,
  getSubcontractRouteValues,
  getSubcontractRouting,
} from './lib/subcontract-warehouse';
export type {
  ResupplyRuleCriteria,
  ResupplyRuleRef,
  SequenceValues,
  SubcontractPickingTypeCreateInput,
  SubcontractPickingTypeCreateValues,
  SubcontractPickingTypeUpdateInput,
  SubcontractPickingTypeUpdateValues,
  SubcontractSequenceInput,
  SubcontractSequenceValues,
} from './lib/subcontract-warehouse-types';
export {
  getSubcontractPickingTypeCreateValues,
  getSubcontractPickingTypeUpdateValues,
  getSubcontractSequenceValues,
  isGlobalResupplyRouteActive,
  matchesResupplyRule,
  subcontractSequencePrefix,
} from './lib/subcontract-warehouse-types';
export type {
  PortalCounterValues,
  PortalProductionDomainInput,
  PortalProductionFilter,
  PortalProductionFilterKey,
  PortalProductionSorting,
  PortalProductionSortKey,
} from './lib/portal';
export {
  buildPortalProductionDomain,
  portalProductionFilters,
  portalProductionSortings,
  preparePortalCounterValues,
} from './lib/portal';
export type { BomOverviewNode } from './lib/bom-overview';
export {
  SERVICES_TO_REMOVE,
  hasSubcontractBom,
  isSubcontractSummary,
  quantListViewShowOnHandOnly,
  servicesToRemove,
  showSubcontractorAvailabilities,
  totalColspan,
} from './lib/bom-overview';
export type {
  BomComponentLineRef,
  ComponentAvailability,
  ComponentAvailabilityInput,
  SubcontractArrayLine,
  SubcontractingArrayLine,
  SubcontractingCost,
  SubcontractingCostInput,
  SubcontractingLine,
  SubcontractingLineInput,
  SubcontractingSellerInfo,
  SubcontractSellerSource,
  SpecialRulesInput,
  UseSubcontractingRulesInput,
} from './lib/report-bom-structure';
export type {
  SubcontractQuantities,
  SubcontractQuantitiesInput,
  SubcontractResupply,
  SubcontractResupplyInput,
  SubcontractRouteInfo,
  SubcontractRouteInfoInput,
} from './lib/report-bom-route';
export {
  appendSubcontractingLine,
  applySubcontractingCost,
  computeComponentAvailableQty,
  computeComponentForecastAvailableQty,
  computeSubcontractComponentAvailability,
  getSubcontractingLine,
  isPdfDocSubcontract,
  isSubcontractAvailable,
  mergeSubcontractComponentFields,
  needSpecialRules,
  shouldComputeSubcontractingData,
  shouldUseSubcontractingRules,
  subcontractSellerSource,
} from './lib/report-bom-structure';
export {
  computeSubcontractQuantities,
  computeSubcontractResupply,
  selectSubcontractRouteInfo,
} from './lib/report-bom-route';
export type {
  ComponentMoveQuantities,
  ComponentMoveQuantitiesInput,
  ComponentsReplenishmentInput,
  ComponentSummaryUpdate,
  LocationIdsInput,
  ReplenishmentSummary,
} from './lib/report-mo-overview';
export {
  componentSummaryUpdate,
  footerColspan,
  formatComponentMoveQuantities,
  getSubcontractLocationIds,
  moSummaryIsSubcontract,
  shouldCheckComponentReceipt,
  shouldComputeWarehouseReplenishment,
  shouldGetComponentReplenishment,
} from './lib/report-mo-overview';
export type {
  SubcontractingMoveLineRef,
  SubcontractingProductionRef,
  TrackedSyncInput,
  UomEqual,
  TrackedSyncPlan,
  UntrackedSyncInput,
  UntrackedSyncPlan,
} from './lib/subcontract-move-sync';
export { planTrackedSync, planUntrackedSync } from './lib/subcontract-move-sync';
export type { SubcontractConfirmInput, SubcontractConfirmValues } from './lib/subcontract-confirm';
export {
  pickSubcontractingLocation,
  shouldConvertToSubcontract,
  subcontractConfirmValues,
} from './lib/subcontract-confirm';
export type { SerialWarningInput } from './lib/subcontract-move-line';
export {
  adjustSerialWarningMessage,
  shouldAdjustSerialWarning,
  shouldSyncSubcontractProductionsOnWrite,
} from './lib/subcontract-move-line';
export type {
  SubcontractingLocationValues,
  SubcontractorLocationDefault,
} from './lib/subcontract-company';
export {
  subcontractingLocationValues,
  subcontractorLocationDefault,
} from './lib/subcontract-company';
