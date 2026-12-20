/**
 * Public DR Congo localization entry point: chart-template defaults, the
 * SYSCOHADA/SYSCEBNL tax data and the VAT report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  CD_BUNDLE,
  CD_CHARTS,
  CD_CHART_CODES,
  CD_COUNTS,
  CD_TAG_NAMES,
  isCdChartCode,
} from './lib/bundle';
export type {
  CdBundle,
  CdBundleCounts,
  CdBundleProvenance,
  CdChartBundle,
  CdChartCode,
  CdFiscalPositionBundleRow,
  CdRepartitionBundleRow,
  CdTaxBundleRow,
  CdTaxGroupBundleRow,
  CdTranslatedText,
} from './lib/bundle';
export { CD_COUNTRY_CODE, CD_COUNTRY_XMLID, cdChartTemplate } from './lib/chart-template';
export type {
  CdChartTemplate,
  CdTemplateDefaultValue,
  CdTemplateFieldValues,
  CdTemplateRefModel,
} from './lib/chart-template';
export { CD_TAX_REPORT, validateCdTaxReport } from './lib/report';
export type {
  CdReportColumn,
  CdReportExpression,
  CdReportFoldability,
  CdReportLine,
  CdReportReferences,
  CdTaxReport,
} from './lib/report';
export { CdDataError } from './lib/errors';
export type { CdDataErrorCode } from './lib/errors';
