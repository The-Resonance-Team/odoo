/**
 * Public Belgium localization entry point.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  BE_ACCOUNTS,
  BE_DEPRECIATION_MODELS,
  BE_FISCAL_POSITIONS,
  BE_TAXES,
  BE_TAX_GROUPS,
  beTemplateAccounts,
} from './lib/bundle';
export type {
  BeAccountBundleRow,
  BeChartBundle,
  BeDepreciationModelBundleRow,
  BeFiscalPositionBundleRow,
  BeFiscalPositionMapping,
  BeRepartitionBundleRow,
  BeTaxBundleRow,
  BeTaxGroupBundleRow,
  BeTemplateCode,
  BeTranslatedText,
} from './lib/bundle';
export { BE_TAX_REPORT } from './lib/report';
export type {
  BeReportColumn,
  BeReportExpression,
  BeReportFoldability,
  BeReportLine,
  BeReportReferences,
  BeTaxReport,
} from './lib/report';
export {
  beChartTemplateDefaults,
  beCompanyDefaults,
  beJournalDefaults,
  beTemplateMetadata,
} from './lib/template-defaults';
export { beAccountDefaults } from './lib/template-accounts';
export type { BeChartTemplateDefaults, BeTemplateMetadata } from './lib/template-defaults';
export type {
  BeTemplateDefaultValue,
  BeTemplateFieldValues,
  BeTemplateRefModel,
} from './lib/template-types';
export {
  assertBeCashRoundingTargets,
  BE_BANK_FEES_RECONCILIATION_ACCOUNT_XMLID,
  BE_NON_DEDUCTIBLE_ACCOUNT_XMLID,
  beCashRoundingDefault,
  beCashRoundingResetPlan,
  bePostLoadNonDeductibleAccount,
  beReconcileModelDefaults,
} from './lib/template-operations';
export type {
  BeCashRoundingDefault,
  BeCashRoundingResetPlan,
  BeCashRoundingState,
  BeReconcileModelDefault,
} from './lib/template-operations';
export {
  invoiceReferenceForInvoice,
  invoiceReferenceForPartner,
} from './lib/structured-communication';
export type { BeRecordId } from './lib/structured-communication';
export {
  BE_INVOICE_REFERENCE_MODEL,
  BE_INVOICE_REFERENCE_MODEL_FALLBACK,
  BE_INVOICE_REFERENCE_MODEL_LABEL,
  BE_TAX_SCOPES,
  beInvoiceReferenceModelOnDelete,
} from './lib/selections';
export type { BeTaxScopeSelection } from './lib/selections';
export {
  BE_NO_SUBJECT_TO_VAT_FISCAL_POSITION_XMLID,
  BE_VAT_DISABLED_DEFAULT_TAX_XMLID,
  BE_VAT_DISABLED_PURCHASE_TAX_XMLIDS,
  beDefaultVatDisabledTaxXmlid,
  beVatDisabledApplies,
  beVatDisabledPlan,
  beVatDisabledTaxReplacements,
} from './lib/vat-disabled';
export type {
  BeTaxAmountRow,
  BeVatDisabledChartData,
  BeVatDisabledCompany,
  BeVatDisabledPlan,
  BeVatDisabledTaxAmount,
  BeVatDisabledTaxReplacement,
} from './lib/vat-disabled';
export { BeDataError } from './lib/errors';
export type { BeDataErrorCode } from './lib/errors';
