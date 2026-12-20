/**
 * Public Japan localization entry point: chart/tax bundle, chart-template
 * defaults and the JCT tax report structure. Implementation is private under
 * lib/ (packages/README.md).
 */
export { jpChartTemplateDefaults } from './lib/template-defaults';
export type {
  JpChartTemplateDefaults,
  JpTemplateDefaultValue,
  JpTemplateFieldValues,
  JpTemplateRefModel,
} from './lib/template-defaults';
export { JpTemplateError } from './lib/errors';
export type { JpTemplateErrorCode } from './lib/errors';

export {
  JP_ACCOUNTS,
  JP_ACCOUNT_TAGS,
  JP_COUNTS,
  JP_DEPRECIATION_MODELS,
  JP_FISCAL_POSITIONS,
  JP_PROVENANCE,
  JP_TAG_NAMES,
  JP_TAXES,
  JP_TAX_GROUPS,
} from './lib/bundle';
export type {
  JpAccountBundleRow,
  JpAccountTagBundleRow,
  JpBundleCounts,
  JpDepreciationModelBundleRow,
  JpFiscalPositionBundleRow,
  JpRepartitionBundleRow,
  JpTaxBundleRow,
  JpTaxGroupBundleRow,
  JpTranslatedText,
} from './lib/bundle';

export { JP_REPORT_COUNTS, JP_TAX_REPORTS } from './lib/report';
export type {
  JpAggregationTerm,
  JpReport,
  JpReportColumn,
  JpReportCounts,
  JpReportExpression,
  JpReportFoldability,
  JpReportLine,
  JpReportReferences,
} from './lib/report';
