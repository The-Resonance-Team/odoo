// Public entry point: pure ports of Odoo 20 sale_management behavior (the
// quotation template computes, lines, section layout, visibility and the
// digest KPI). Implementation lives in lib/ and is private
// (packages/README.md). Views, data, report SQL, controllers, wizards and
// ORM/DML are not ported; docs/diff/sale-management.md maps every method.

export type { SaleTotalKpiInput, SaleTotalKpiSettingsInput } from './lib/digest';
export {
  computeSaleTotalKpiSettings,
  planSaleTotalKpi,
  SALE_TOTAL_STATE_DOMAIN,
} from './lib/digest';

export type {
  CanBeSavedAsTemplateInput,
  CreateCommand,
  LineOptionalInput,
  PreparedTemplateLineValues,
  SetCommand,
  TemplateLineValuesInput,
} from './lib/sale-order-line';
export {
  canBeEditedOnPortal,
  canBeSavedAsTemplate,
  isLineOptional,
  prepareTemplateLineValues,
} from './lib/sale-order-line';

export type {
  ComparableOrderLine,
  OrderLineCommand,
  TemplateFieldOverridesInput,
  TemplateMailInput,
  TemplateNoteInput,
  TemplateOrderValuesInput,
  ValidityDateInput,
} from './lib/sale-order';
export {
  areTemplateLinesEquivalent,
  computeTemplateFieldOverrides,
  computeTemplateNote,
  computeTemplateValidityDate,
  getConfirmationTemplate,
  planTemplateOrderLines,
  prepareTemplateOrderValues,
  shouldSendTemplateMail,
} from './lib/sale-order';

export type {
  CatalogCurrencyInput,
  PrepaymentPercentInput,
  ProductlessLine,
  TemplateCompanyCheckInput,
  TemplateCompanyCheckResult,
  UserHasAccessInput,
} from './lib/sale-order-template';
export {
  canUnlinkSectionTemplate,
  checkPrepaymentPercent,
  checkTemplateCompany,
  computeCatalogCurrency,
  computeHasProductlessLines,
  computeTemplatePrepaymentPercent,
  computeTemplateRequireSignature,
  computeTemplateUserHasAccess,
  SHARED_TEMPLATE_PRODUCT_ERROR,
} from './lib/sale-order-template';

export type {
  CustomAttributeValue,
  DefaultDescriptionInput,
  InverseLabelInput,
  LabelInput,
  MultilineVariantsInput,
  NoVariantAttributeValue,
  TemplateLineNameInput,
} from './lib/template-line-description';
export {
  computeDefaultDescription,
  computeMultilineVariants,
  computeTemplateLineLabel,
  computeTemplateLineName,
  inverseTemplateLineLabel,
} from './lib/template-line-description';

export type {
  CustomValueFilterInput,
  CustomValueRef,
  DisplayTypeChangeInput,
  DisplayTypeDefaultsInput,
  NoVariantValueFilterInput,
  NoVariantValueRef,
  OrderLineValuesInput,
  ParentIdsInput,
  PreparedOrderLineValues,
  ProductUomIdInput,
  TaxSetCommand,
  TemplateLineGroup,
  TemplateSectionLine,
} from './lib/template-line-values';
export {
  applyDisplayTypeDefaults,
  checkDisplayTypeChange,
  computeParentIds,
  computeSectionQty,
  computeSectionUomId,
  computeTemplateLineProductUomId,
  DISPLAY_TYPE_CHANGE_ERROR,
  filterCustomAttributeValues,
  filterNoVariantAttributeValues,
  prepareOrderLineValues,
} from './lib/template-line-values';
