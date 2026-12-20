/**
 * Public Cameroon localization entry point: both chart bundles (companies and
 * associations), their chart-template defaults and the VAT report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  CM_CHART_BUNDLES,
  CM_CHART_CODES,
  CM_COUNTRY_CODE,
  CM_PROVENANCE,
  cmBundleCounts,
  cmChartBundle,
  cmFiscalPosition,
  cmTax,
  cmTaxesForFiscalPosition,
  cmTaxGroup,
} from './lib/bundle';
export type {
  CmBundleCounts,
  CmBundleProvenance,
  CmChartBundle,
  CmChartCode,
  CmFiscalPositionBundleRow,
  CmRepartitionBundleRow,
  CmTaxBundleRow,
  CmTaxGroupBundleRow,
  CmTranslatedText,
} from './lib/bundle';
export { cmChartTemplateDefaults } from './lib/template-defaults';
export type {
  CmChartTemplate,
  CmTemplateDefaultValue,
  CmTemplateEvidence,
  CmTemplateFieldValues,
  CmTemplateRefModel,
} from './lib/template-defaults';
export {
  CM_REPORT_PROVENANCE,
  CM_TAX_REPORT,
  cmReportAggregationTargets,
  cmReportExpressions,
  cmReportTagNames,
  cmReportUnresolvedLineCodes,
} from './lib/report';
export type {
  CmReportColumn,
  CmReportExpression,
  CmReportFoldability,
  CmReportLine,
  CmReportProvenance,
  CmReportReferences,
  CmTaxReport,
} from './lib/report';
export { CmDataError } from './lib/errors';
export type { CmDataErrorCode } from './lib/errors';
