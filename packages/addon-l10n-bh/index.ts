/**
 * Public Bahrain localization entry point: chart data, chart-template
 * defaults, the GCC invoice-title decision, automatic fiscal-position
 * matching and both VAT report structures.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  BH_ACCOUNTS,
  BH_COUNTRY_CODE,
  BH_FISCAL_POSITIONS,
  BH_PROVENANCE,
  BH_TAG_NAMES,
  BH_TAXES,
  BH_TAX_GROUPS,
  bhAccount,
  bhBundleCounts,
  bhTax,
} from './lib/bundle';
export type {
  BhAccountBundleRow,
  BhBundleCounts,
  BhFiscalPositionBundleRow,
  BhRepartitionBundleRow,
  BhTaxBundleRow,
  BhTaxGroupBundleRow,
  BhTranslatedText,
} from './lib/bundle';
export { bhChartTemplateDefaults } from './lib/template-defaults';
export type {
  BhChartCode,
  BhChartTemplate,
  BhTemplateDefaultValue,
  BhTemplateFieldValues,
  BhTemplateRefModel,
} from './lib/template-defaults';
export { bhInvoiceTitle } from './lib/invoice-title';
export type { BhInvoiceTitle, BhInvoiceTitleInput } from './lib/invoice-title';
export { GCC_COUNTRY_CODES, bhFiscalPositionForCountry, isGccCountry } from './lib/fiscal-position';
export type { GccCountryCode } from './lib/fiscal-position';
export {
  BH_REPORT_PROVENANCE,
  BH_TAX_REPORTS,
  bhReportAggregationTargets,
  bhReportExpressions,
  bhReportTagNames,
  bhReportUnresolvedLineCodes,
  bhTaxReport,
} from './lib/report';
export type {
  BhReportColumn,
  BhReportExpression,
  BhReportFoldability,
  BhReportKind,
  BhReportLine,
  BhReportReferences,
  BhTaxReport,
} from './lib/report';
export { BhDataError } from './lib/errors';
export type { BhDataErrorCode } from './lib/errors';
