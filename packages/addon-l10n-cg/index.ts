/**
 * Public Congo localization entry point: chart-template defaults, the
 * SYSCOHADA/SYSCEBNL tax data and the VAT report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  CG_BUNDLE,
  CG_CHARTS,
  CG_CHART_CODES,
  CG_COUNTS,
  CG_TAG_NAMES,
  isCgChartCode,
} from './lib/bundle';
export type {
  CgBundle,
  CgBundleCounts,
  CgBundleProvenance,
  CgChartBundle,
  CgChartCode,
  CgFiscalPositionBundleRow,
  CgRepartitionBundleRow,
  CgTaxBundleRow,
  CgTaxGroupBundleRow,
  CgTranslatedText,
} from './lib/bundle';
export { CG_COUNTRY_CODE, CG_COUNTRY_XMLID, cgChartTemplate } from './lib/chart-template';
export type {
  CgChartTemplate,
  CgTemplateDefaultValue,
  CgTemplateFieldValues,
  CgTemplateRefModel,
} from './lib/chart-template';
export { CG_TAX_REPORT, validateCgTaxReport } from './lib/report';
export type {
  CgReportColumn,
  CgReportExpression,
  CgReportFoldability,
  CgReportLine,
  CgReportReferences,
  CgTaxReport,
} from './lib/report';
export { CgDataError } from './lib/errors';
export type { CgDataErrorCode } from './lib/errors';
