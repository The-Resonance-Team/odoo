/**
 * Public Benin localization entry point: chart data, chart-template defaults
 * and the VAT report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  BJ_CHARTS,
  BJ_COUNTRY_CODE,
  BJ_PROVENANCE,
  BJ_TAG_NAMES,
  bjBundleCounts,
  bjChart,
} from './lib/bundle';
export type {
  BjBundleCounts,
  BjChartBundle,
  BjChartCode,
  BjFiscalPositionBundleRow,
  BjRepartitionBundleRow,
  BjTaxBundleRow,
  BjTaxGroupBundleRow,
  BjTranslatedText,
} from './lib/bundle';
export { bjChartTemplateDefaults } from './lib/template-defaults';
export type {
  BjChartTemplate,
  BjTemplateDefaultValue,
  BjTemplateFieldValues,
  BjTemplateRefModel,
} from './lib/template-defaults';
export { BJ_TAX_REPORT } from './lib/report';
export type {
  BjReportColumn,
  BjReportExpression,
  BjReportFoldability,
  BjReportLine,
  BjReportReferences,
  BjTaxReport,
} from './lib/report';
export { BjDataError } from './lib/errors';
export type { BjDataErrorCode } from './lib/errors';
