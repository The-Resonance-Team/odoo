/**
 * Public Burkina Faso localization entry point: chart data, chart-template
 * defaults and the VAT report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  BF_CHARTS,
  BF_COUNTRY_CODE,
  BF_PROVENANCE,
  BF_TAG_NAMES,
  bfBundleCounts,
  bfChart,
} from './lib/bundle';
export type {
  BfBundleCounts,
  BfChartBundle,
  BfChartCode,
  BfFiscalPositionBundleRow,
  BfRepartitionBundleRow,
  BfTaxBundleRow,
  BfTaxGroupBundleRow,
  BfTranslatedText,
} from './lib/bundle';
export { bfChartTemplateDefaults } from './lib/template-defaults';
export type {
  BfChartTemplate,
  BfTemplateDefaultValue,
  BfTemplateFieldValues,
  BfTemplateRefModel,
} from './lib/template-defaults';
export { BF_TAX_REPORT } from './lib/report';
export type {
  BfReportColumn,
  BfReportExpression,
  BfReportFoldability,
  BfReportLine,
  BfReportReferences,
  BfTaxReport,
} from './lib/report';
export { BfDataError } from './lib/errors';
export type { BfDataErrorCode } from './lib/errors';
