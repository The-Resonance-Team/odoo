// Public entry point: pure ports of the Odoo 20 sale_timesheet addon.
// Implementation lives in lib/ and is private (packages/README.md). The ORM
// models, tables, controllers, views, assets, QWeb and translations are not
// ported; docs/diff/sale_timesheet.md maps every method to its status.

export type { BillableTypeOption } from './lib/billable-types';
export {
  getSaleTimesheetBillableTypes,
  PORTAL_BILLABLE_TYPES,
  SALE_DOMAIN_BILLABLE_TYPES,
  SALE_TIMESHEET_BILLABLE_TYPES,
  selectionBillableType,
} from './lib/billable-types';

export type { Domain, DomainLeaf, DomainTerm } from './lib/domain';
export { and, not, or } from './lib/domain';

export type {
  PricingType,
  EmployeeMappingRef,
  DetermineSaleLineInput,
} from './lib/timesheet-sale-line';
export {
  checkTimesheetCanBeBilled,
  computeCommercialPartnerId,
  computeHourlyCost,
  computeSoLineValue,
  computeTimesheetOrderId,
  computeTimesheetProductId,
  determineSaleLine,
  selectEmployeeMappingEntry,
} from './lib/timesheet-sale-line';

export type {
  BillingType,
  InvoicePolicy,
  ProductType,
  ProjectBillableTypeInput,
  ReinvoiceMoveRef,
  ServiceType,
} from './lib/timesheet-billing';
export {
  computeCategoryReport,
  computeProjectBillableType,
  getInvoicedLineDeleteError,
  getInvoicedLineWriteError,
  getRestrictedFieldsWhenInvoiced,
  getTimesheetsToMerge,
  isNotBilled,
  isReadonlyTimesheet,
  isSoLineEditedWriteValue,
  isUpdatableTimesheet,
  TIMESHEET_DELETE_ERROR,
  TIMESHEET_WRITE_ERROR,
} from './lib/timesheet-billing';

export type { TimesheetSaleDomainInput } from './lib/timesheet-domains';
export {
  getDeliveredQuantityByAnalyticDomain,
  getSaleLineOrConfirmedOrderDomain,
  getTaskEffectiveHoursDomain,
  getTaskPortalTimesheetDomain,
  getTimesheetDeliveredQuantityDomain,
  getTimesheetPortalDomain,
  getTimesheetSaleDomain,
} from './lib/timesheet-domains';

export type {
  AnalyticAccountRef,
  MandatoryPlanRef,
  TimesheetAccountsInput,
  TimesheetAccountsResult,
} from './lib/timesheet-accounts';
export {
  computeTimesheetAccountId,
  convertSolUom,
  parseDistributionAccountIds,
  planTimesheetAccounts,
} from './lib/timesheet-accounts';

export type { ProjectSaleOrderCounts, ProjectPartnerInput } from './lib/project-pricing';
export {
  checkSaleLineType,
  computeAnalyticAccountCompanyId,
  computeBillingType,
  computePricingType,
  computeProjectPartnerId,
  computeProjectSaleOrderCounts,
  computeProjectTimesheetProductId,
  computeWarningEmployeeRate,
  defaultGetTimesheetProductId,
  defaultTimesheetProductId,
  getTemplateDefaultContextWhitelist,
  matchesPricingType,
  SALE_LINE_EXPENSE_ERROR,
  SALE_LINE_NOT_SERVICE_ERROR,
  searchPricingTypeDomain,
} from './lib/project-pricing';

export type {
  ProjectMappingRef,
  TimesheetSaleLineAssignment,
  TimesheetSaleLineRef,
} from './lib/project-timesheet-lines';
export {
  planTimesheetSaleLineAssignments,
  selectProjectSaleLineId,
  selectTimesheetsForSaleLineUpdate,
  shouldClearTaskTimesheetSoLine,
  shouldComputeProjectSaleLineId,
} from './lib/project-timesheet-lines';

export type {
  LastSolDomainInput,
  TaskRemainingHoursInput,
  TaskRemainingTimesheet,
} from './lib/task-sale-line';
export {
  computeHasMultiSol,
  computeIsProjectMapEmpty,
  computeRemainingHoursSo,
  computeSaleLineFromLastSol,
  getActionViewSoIds,
  getDefaultPartnerId,
  getLastSolOfCustomerDomain,
  getNotBilledTimesheets,
  getTaskPortalReadableFields,
  isNegativeOperator,
  searchRemainingHoursSo,
} from './lib/task-sale-line';

export type {
  AllocatedHoursOrderLine,
  ProjectAllocatedHours,
  QtyToInvoicePlan,
  SaleLineDisplayNameInput,
} from './lib/sale-order-line';
export {
  aggregateDeliveredQuantities,
  computeInvoicingTimesheetEnabled,
  computeProjectAllocatedHours,
  computeRemainingHours,
  computeRemainingHoursAvailable,
  computeSaleLineDisplayName,
  convertQtyCompanyHours,
  getProductServicePolicy,
  getTimesheetQtyToInvoiceDomain,
  isLineReinvoicable,
  planQtyToInvoice,
  shouldRecomputeTimesheetQtyToInvoice,
} from './lib/sale-order-line';

export type { PrepaidLineRef, ServiceOrderLineRef } from './lib/sale-order';
export {
  computeShowHoursRecordedButton,
  computeTimesheetCounts,
  computeTimesheetTotalDuration,
  getOrderWithValidServiceProduct,
  getPrepaidServiceLinesToUpsell,
  planUpsellActivity,
  selectDefaultSaleLine,
  selectUpsellableOrders,
  shouldComputeUpsellOnInvoiceStatus,
  shouldResetUpsellWarning,
} from './lib/sale-order';

export type { CalendarHoursRef } from './lib/employee-map';
export {
  computeDisplayCost,
  computeExistingEmployeeIds,
  computeIsCostChanged,
  computeMappingCost,
  computeMappingCurrencyId,
  computeMappingPriceUnit,
  computeMappingSaleLineId,
  EMPLOYEE_MAPPING_UNIQUENESS_ERROR,
  getWorkingHoursPerCalendar,
  inverseDisplayCost,
  planProjectPartnerFromMapping,
} from './lib/employee-map';

export type { ServiceFieldsOnchangeInput, ServicePolicyUpdates } from './lib/product-service';
export {
  computeServiceUpsellThresholdRatio,
  computeVisibleReinvoicePolicy,
  getMasterDataError,
  getOnchangeServicePolicyUpdates,
  getServiceToGeneralMap,
  INVOICING_TOOLTIP_TIMESHEET,
  isDeliveredTimesheet,
  MASTER_TIMESHEET_PRODUCT_ERROR,
  onchangeServiceFields,
  prepareInvoicingTooltip,
  selectionServicePolicy,
} from './lib/product-service';

export type { TimesheetMoveRef, TimesheetRelink } from './lib/account-move';
export {
  computeMoveTimesheetCounts,
  computeMoveTimesheetTotalDuration,
  filterDynamicAttachmentPlaceholders,
  getCreditNoteTimesheetsToClear,
  getInvoicedLinesDomain,
  getServicesAnalyticLineDomain,
  planInvoiceLineUnlinkTimesheets,
  planReversalTimesheetRelink,
} from './lib/account-move';

export type { PortalSearchDomainInput, SearchbarEntry } from './lib/portal';
export {
  getInvoicePortalLink,
  getInvoiceTimesheetDomain,
  getPortalSearchDomain,
  getSaleOrderPortalTitle,
  getSaleOrderTimesheetDomain,
  getSearchbarGroupby,
  getSearchbarInputs,
  getSearchbarSortings,
} from './lib/portal';

export {
  getEmployeeDefaultCompanyId,
  selectFutureTimesheetsForDeparture,
  selectPostInitProducts,
  selectPostInitTimesheets,
  shouldMarkSoLineEdited,
} from './lib/misc';

export type { TimesheetRevenueInput } from './lib/timesheet-report';
export {
  computeBillableTime,
  computeNonBillableTime,
  computeTimesheetMargin,
  computeTimesheetRevenue,
} from './lib/timesheet-report';

export type { TimesheetUom } from './lib/uom';
export { sharesUomReference } from './lib/uom';

export { formatPortalHours, pythonRound, pythonStringList } from './lib/numeric';
