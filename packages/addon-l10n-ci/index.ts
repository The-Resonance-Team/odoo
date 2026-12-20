/**
 * Public Ivory Coast localization entry point: chart data, chart-template
 * defaults and the VAT report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  CI_CHARTS,
  CI_COUNTRY_CODE,
  CI_PROVENANCE,
  CI_TAG_NAMES,
  ciBundleCounts,
  ciChart,
} from './lib/bundle';
export type {
  CiBundleCounts,
  CiChartBundle,
  CiChartCode,
  CiFiscalPositionBundleRow,
  CiProvenance,
  CiRepartitionBundleRow,
  CiTaxBundleRow,
  CiTaxGroupBundleRow,
  CiTranslatedText,
} from './lib/bundle';
export { ciChartTemplateDefaults } from './lib/template-defaults';
export type {
  CiChartTemplate,
  CiTemplateDefaultValue,
  CiTemplateFieldValues,
  CiTemplateRefModel,
} from './lib/template-defaults';
export { CI_TAX_REPORT } from './lib/report';
export type {
  CiReportColumn,
  CiReportExpression,
  CiReportFoldability,
  CiReportLine,
  CiReportReferences,
  CiTaxReport,
} from './lib/report';
export { CiDataError } from './lib/errors';
export type { CiDataErrorCode } from './lib/errors';
