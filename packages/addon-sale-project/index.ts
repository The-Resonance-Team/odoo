// Public entry point: pure ports of Odoo 20 sale_project. Implementation
// lives in lib/ and is private (packages/README.md). Views, assets, QWeb,
// i18n, controllers, wizards and all ORM/DML are not ported; the ledger
// docs/diff/sale_project.md maps every method.

export {
  BILLABLE_TYPES,
  MILESTONE_FIELDS_TO_EXPORT_EXTRA,
  PROJECT_REPORT_GROUP_BY_EXTRA,
  PROJECT_REPORT_SELECT_EXTRA,
  RECURRING_FIELDS_TO_COPY_EXTRA,
  REVENUE_BILLABLE_TYPES,
  SALEABLE_SERVICE_TRACKING_TYPES,
  SALE_PROJECT_SERVICE_TRACKINGS,
  SALE_REPORT_PROJECT_SELECT,
  SERVICE_TO_GENERAL_MAP,
  TASK_PORTAL_READABLE_FIELDS,
} from './lib/fields';
export type { BillableTypeEntry, SaleProjectServiceTracking } from './lib/fields';

export type {
  ProjectTemplateError,
  ProjectTemplateErrorCode,
  ProjectTemplateCheckInput,
  ProductTypeWriteValues,
  ServiceGeneralValues,
  ServiceTrackingTooltipCode,
  ServiceTrackingValues,
} from './lib/service-policy';
export {
  applyServiceTrackingOnchange,
  checkProjectAndTemplate,
  computeServicePolicy,
  computeTaskTemplateId,
  getGeneralToService,
  getSaleableTrackingTypes,
  getServicePolicyValues,
  getServiceToGeneral,
  inverseServicePolicy,
  normalizeProductTypeWrite,
  prepareInvoicingTooltipCode,
  prepareServiceTrackingTooltipCode,
} from './lib/service-policy';

export type { WarningPartner } from './lib/sale-warning';
export { computeSaleWarningText } from './lib/sale-warning';

export type {
  MilestoneDefaultInput,
  MilestoneHandlingInput,
  MilestoneHandlingMilestone,
  MilestoneHandlingPlan,
  MilestoneSaleLineCandidate,
} from './lib/milestones';
export {
  allMilestonePercentagesZero,
  computeMilestonesQtyDelivered,
  computeProductUomQty,
  computeQuantityPercentage,
  getMilestoneFieldsToExport,
  planMilestoneHandling,
  selectDefaultMilestoneSaleLine,
} from './lib/milestones';

export type { NamingProduct, SaleLineShortName } from './lib/naming';
export {
  computeBaseProjectName,
  computeCreateProjectDefaultName,
  computeGeneratedProjectName,
  computeSaleLineShortName,
  computeTaskName,
  computeTaskTitleAndDescription,
  computeWizardProjectName,
} from './lib/naming';

export type {
  EditableFormCreateOrderValues,
  EditableFormDefaults,
  EditableFormDefaultsInput,
  InvoiceAnalyticDistributionInput,
  SaleLineAnalyticDistributionInput,
} from './lib/sale-order-line';
export {
  analyticDistributionsEqual,
  computeSaleLineAnalyticDistribution,
  convertQtyCompanyHours,
  getEditableFormDefaults,
  getProductFromSolNameDomain,
  getProductServicePolicy,
  isProductUpdatableLocked,
  prepareInvoiceAnalyticDistribution,
  shouldResetCopiedAnalyticDistribution,
} from './lib/sale-order-line';

export type {
  ProjectValues,
  ProjectValuesInput,
  TaskTemplateValues,
  TaskTemplateValuesInput,
  TaskValues,
  TaskValuesInput,
} from './lib/project-task-values';
export {
  countProjectGeneratingLines,
  getProjectAccountVals,
  prepareProjectValues,
  prepareTaskTemplateValues,
  prepareTaskValues,
} from './lib/project-task-values';

export type {
  ExistingProjectLine,
  ProjectKey,
  ServiceGenerationInput,
  ServiceGenerationLine,
  ServiceGenerationOperation,
  ServiceGenerationPlan,
} from './lib/service-generation';
export {
  isNewProjectLine,
  isServiceGenerationCandidate,
  isTaskGlobalProjectLine,
  planServiceGeneration,
} from './lib/service-generation';

export type { ProjectButtonValues, SaleOrderLineRef } from './lib/sale-order';
export {
  computeCompletedTaskPercentage,
  computeIsProductMilestone,
  computeMilestoneCount,
  computeOriginFromTask,
  computeProjectRequired,
  computeShowProjectAndTaskButton,
  computeVisibleProject,
  getFirstServiceLine,
  sortLinesBySequence,
} from './lib/sale-order';

export type { SaleOrderTaskCounts, TaskGroupRow, TasksIdsDomain } from './lib/sale-order-tasks';
export { computeTasksIds, getTasksIdsDomain } from './lib/sale-order-tasks';

export type {
  CreateProjectContext,
  CreateProjectContextInput,
  DomainGroup,
  MilestoneActionDefaults,
  ProjectCandidate,
  ProjectIdsInput,
  ProjectIdsValues,
  ViewProjectActionInput,
  ViewProjectActionPlan,
} from './lib/sale-order-project';
export {
  buildCreateProjectContext,
  computeProjectIds,
  getMilestoneActionDefaults,
  planViewProjectAction,
  selectCreateProjectSaleLine,
  selectViewProjectSaleLine,
} from './lib/sale-order-project';

export type {
  InvoiceStatusLink,
  PartnerComputeInput,
  ProjectDefaultValues,
  RealCostValues,
  SaleOrderCounts,
  SaleOrderCountsInput,
} from './lib/project';
export {
  checkAllowBillableProjects,
  computeDisplaySalesStatButtons,
  computeInvoiceCount,
  computeProjectPartnerId,
  computeProjectSaleLineId,
  computeRealCost,
  computeSaleOrderCounts,
  getHidePartner,
  getProjectDefaultGetValues,
  getProjectsForInvoiceStatus,
  getTemplateDefaultContextWhitelist,
  getTemplateToProjectConfirmationCallbacks,
  hasTemplateUnlinkWarning,
  mapTasksDefaultValues,
  onchangePartnerId,
  onchangeReinvoicedSaleOrderId,
  onchangeSaleLineId,
} from './lib/project';

export type {
  InversePartnerInput,
  SaleLineTypeCheckInput,
  SaleLineTypeError,
  TaskSaleLineInput,
  TaskSaleOrderInput,
  TaskSaleOrderValues,
} from './lib/project-task';
export {
  checkSaleLineType,
  computeDisplaySaleOrderButton,
  computeTaskSaleLine,
  computeTaskSaleOrderId,
  computeTaskToInvoice,
  getTaskPortalReadableFields,
  getTaskRatingPartner,
  getTaskTemplateDefaultContextWhitelist,
  inverseTaskPartnerId,
  isTaskProjectToMakeBillable,
  onchangeTaskPartnerId,
  planGroupExpandSalesOrders,
  shouldKeepTaskPartner,
} from './lib/project-task';

export type {
  BillableTypeInput,
  BillableTypeResult,
  DistributionLine,
  MappingDomain,
  MoveLineDistributionTarget,
  MoveLineRow,
  ProjectDistributionRow,
  RootPlanAccount,
  SaleOrderRow,
  SoMappingInput,
} from './lib/analytic';
export {
  computeCategoryReport,
  computeProjectBillableType,
  getBillableProduct,
  getBillableTypeValues,
  getInvoiceType,
  getSoMappingDomain,
  getSoMappingFromProject,
  keepsProjectDistribution,
  shouldReceiveProjectDistribution,
} from './lib/analytic';

export type { RoleUserCommand, TemplateLineValues } from './lib/misc';
export {
  computeRoleToUsersCommands,
  computeShowRatingActive,
  getProjectReportGroupBy,
  getProjectReportSelect,
  getRecurringFieldsToCopy,
  getSaleReportSelectDict,
  getTemplateViewContext,
  getTemplateWhitelistFields,
  isSaleLineReadonly,
  onchangeProjectIds,
  prepareTemplateLineValues,
  shouldCheckBillableProjects,
  shouldRestoreAllowBillable,
} from './lib/misc';
