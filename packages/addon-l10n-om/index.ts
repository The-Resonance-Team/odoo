/**
 * Public Oman localization entry point: chart/tax bundle, chart-template
 * defaults and the VAT Return structure. Implementation is private under
 * lib/ (packages/README.md); Odoo's ORM loading, views and invoice reports are
 * out of scope (docs/diff/l10n-om.md).
 */
export {
  OM_ACCOUNTS,
  OM_COUNTS,
  OM_FISCAL_POSITIONS,
  OM_PROVENANCE,
  OM_TAX_GROUPS,
  OM_TAXES,
} from './lib/bundle';
export type {
  OmAccountBundleRow,
  OmBundleCounts,
  OmBundleProvenance,
  OmFiscalPositionBundleRow,
  OmRepartitionBundleRow,
  OmTaxBundleRow,
  OmTaxGroupBundleRow,
  OmTranslatedText,
} from './lib/bundle';
export { omAccountCode } from './lib/account-codes';
export { omTaxAccountClosure } from './lib/closure';
export { OmBundleError } from './lib/errors';
export type { OmErrorCode } from './lib/errors';
export { omTaxTagNames } from './lib/tags';
export { omChartTemplateDefaults } from './lib/template-defaults';
export type {
  OmChartTemplateDefaults,
  OmTemplateDefaultValue,
  OmTemplateFieldValues,
  OmTemplateRefModel,
} from './lib/template-defaults';
export {
  OM_TAX_REPORT,
  omReportExpressionReferences,
  omReportLineViews,
  omReportTaxTagNames,
} from './lib/report';
export type {
  OmReportColumn,
  OmReportExpression,
  OmReportExpressionView,
  OmReportFoldability,
  OmReportLine,
  OmReportLineView,
  OmReportReferences,
  OmTaxReport,
} from './lib/report';
