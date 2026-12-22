/**
 * Public Central African Republic localization entry point: both chart bundles
 * (companies and associations), their chart-template defaults and the VAT
 * report structure. Implementation is private under lib/ (packages/README.md).
 */
export {
  CF_CHART_BUNDLES,
  CF_CHART_CODES,
  CF_COUNTRY_CODE,
  CF_PROVENANCE,
  cfBundleCounts,
  cfChartBundle,
  cfFiscalPosition,
  cfTax,
  cfTaxesForFiscalPosition,
  cfTaxGroup,
} from './lib/bundle';
export type {
  CfBundleCounts,
  CfBundleProvenance,
  CfChartBundle,
  CfChartCode,
  CfFiscalPositionBundleRow,
  CfRepartitionBundleRow,
  CfTaxBundleRow,
  CfTaxGroupBundleRow,
  CfTranslatedText,
} from './lib/bundle';
export { cfChartTemplateDefaults } from './lib/template-defaults';
export type {
  CfAccountSource,
  CfChartTemplate,
  CfTemplateDefaultValue,
  CfTemplateEvidence,
  CfTemplateFieldValues,
  CfTemplateRefModel,
} from './lib/template-defaults';
export {
  CF_REPORT_PROVENANCE,
  CF_TAX_REPORT,
  cfReportAggregationTargets,
  cfReportExpressions,
  cfReportTagNames,
  cfReportUnresolvedLineCodes,
} from './lib/report';
export type {
  CfReportColumn,
  CfReportExpression,
  CfReportFoldability,
  CfReportLine,
  CfReportProvenance,
  CfReportReferences,
  CfTaxReport,
} from './lib/report';
export { CfDataError } from './lib/errors';
export type { CfDataErrorCode } from './lib/errors';
