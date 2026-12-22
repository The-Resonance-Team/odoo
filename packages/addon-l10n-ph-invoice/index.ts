/**
 * Public Philippine invoice-discount entry point.
 * Implementation is private under lib/ (packages/README.md).
 *
 * Pure port of the Odoo 20 `l10n_ph_invoice` addon: privilege master data,
 * line scoping, discount amounts, tax/price adjustments, the discount
 * allocation plan and the BIR CAS invoice report values. ORM fields, views,
 * reports, access rules and the chart-template loader are out of scope; see
 * docs/diff/l10n-ph-invoice.md.
 */

export { expandCategoryIds } from './lib/categories';

export { hasDiscountPrivilege, isSaleDocument, SALE_DOCUMENT_TYPES } from './lib/move';
export type { DiscountPrivilegeLine, HasDiscountPrivilegeInput } from './lib/move';

export {
  checkDiscountAmount,
  PH_DISCOUNT_PRIVILEGE_TEMPLATES,
  privilegeLabel,
} from './lib/privilege';
export type { PhDiscountPrivilegeTemplate } from './lib/privilege';

export {
  lineMatchesScope,
  onchangePrivilegeScope,
  previewPrivilegeForLine,
  privilegeAppliesToLine,
} from './lib/scope';
export type {
  LineMatchesScopeInput,
  OnchangePrivilegeInput,
  OnchangePrivilegeResult,
  PreviewPrivilegeInput,
  PrivilegeAppliesInput,
  ScopeLine,
} from './lib/scope';

export {
  computeDiscountAmounts,
  discountPriceDetails,
  previewDiscountAmount,
  skipDiscountAmounts,
} from './lib/amounts';
export type {
  DiscountAmounts,
  DiscountAmountsInput,
  DiscountPriceDetails,
  DiscountPriceDetailsInput,
  PreviewDiscountAmountInput,
  SkipDiscountAmountsInput,
} from './lib/amounts';

export {
  adaptPriceUnitToAnotherTaxes,
  adjustPriceUnitFromPrivilege,
  adjustTaxesFromPrivilege,
} from './lib/adjust';
export type {
  AdaptPriceUnitInput,
  AdjustedPriceUnit,
  AdjustedTaxes,
  AdjustPriceUnitFromPrivilegeInput,
  AdjustTaxesInput,
  TaxRecord,
} from './lib/adjust';

export { discountAllocationPlan } from './lib/allocation';
export type {
  DiscountAllocationEntry,
  DiscountAllocationInput,
  DiscountAllocationKey,
  DiscountAllocationPlan,
  DiscountAllocationValues,
} from './lib/allocation';

export { casInvoiceReportValues } from './lib/report';
export type {
  CasCategory,
  CasInvoiceReportInput,
  CasInvoiceReportValues,
  CasInvoiceValues,
  CasPrivilegeLine,
  CasTaxGroupKey,
} from './lib/report';

export {
  autopopulateWizardLineIds,
  checkCanModify,
  checkDocumentFields,
  checkScopeInputs,
  computeAvailableFilters,
  documentCompanyCurrency,
  getDocument,
  linesHaveAppliedPrivileges,
} from './lib/wizard-document';
export type {
  AutopopulateInput,
  AvailableFilterLine,
  DocumentCompanyCurrencyInput,
  DocumentFieldsInput,
  InvoiceLineForWizard,
  MoveStateInput,
  ScopeSelectionInput,
} from './lib/wizard-document';

export { previewWizardLine, wizardLineDisplay } from './lib/wizard-preview';
export type {
  PrivilegeApplication,
  WizardLineDisplay,
  WizardLinePreview,
  WizardLinePreviewInput,
  WizardLineSource,
  WizardLineState,
} from './lib/wizard-preview';

export { planApplyPrivileges, planRemoveAllPrivileges, removalWrite } from './lib/wizard-plan';
export type {
  PlanApplyInput,
  PlanRemoveAllInput,
  PrivilegeApplyPlan,
  PrivilegeLineWrite,
  WizardLineAction,
  WizardLinePlan,
} from './lib/wizard-plan';

export type { ApplyOn, FiscalPositionRef, PrivilegeDiscountType, PrivilegeRef } from './lib/types';
