/**
 * Public Guinea-Bissau localization entry point: chart data, template
 * defaults and the VAT report structure. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  GW_BUNDLE_PROVENANCE,
  GW_CHART,
  GW_CHARTS,
  GW_SYSCEBNL_CHART,
  gwTaxTagNames,
} from './lib/bundle';
export type {
  GwChartBundle,
  GwFiscalPositionBundleRow,
  GwRepartitionBundleRow,
  GwTaxBundleRow,
  GwTaxGroupBundleRow,
  GwTemplateId,
  GwTranslatedText,
} from './lib/bundle';

export { GW_TEMPLATE_IDS, gwChartTemplate } from './lib/chart-templates';
export type { GwChartTemplate } from './lib/chart-templates';

export { GwBundleError } from './lib/errors';
export type { GwBundleErrorCode } from './lib/errors';

export {
  GW_TAX_REPORT,
  gwReportLineCodes,
  gwReportTaxTags,
  gwReportUnresolvedTags,
} from './lib/report';
export type {
  GwReportColumn,
  GwReportExpression,
  GwReportFoldability,
  GwReportHeader,
  GwReportLine,
  GwReportReferences,
  GwTaxReport,
} from './lib/report';
