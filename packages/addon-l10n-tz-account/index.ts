/**
 * Public Tanzania localization entry point: chart-template defaults and the
 * chart/tax/report deployment data. Implementation is private under lib/
 * (packages/README.md).
 */
export { tzChartTemplateDefaults, TzTemplateDefaultError } from './lib/template-defaults';
export type {
  TzChartTemplateDefaults,
  TzTemplateDefaultValue,
  TzTemplateFieldValues,
  TzTemplateRefModel,
} from './lib/template-defaults';

export {
  TZ_ACCOUNTS,
  TZ_COUNTS,
  TZ_FISCAL_POSITIONS,
  TZ_PROVENANCE,
  TZ_TAG_NAMES,
  TZ_TAXES,
  TZ_TAX_GROUPS,
} from './lib/bundle';
export type {
  TzAccountBundleRow,
  TzBundleCounts,
  TzBundleProvenance,
  TzFiscalPositionBundleRow,
  TzRepartitionBundleRow,
  TzTaxBundleRow,
  TzTaxGroupBundleRow,
  TzTranslatedText,
} from './lib/bundle';

export { TZ_TAX_REPORT } from './lib/report';
export type {
  TzReportColumn,
  TzReportExpression,
  TzReportFoldability,
  TzReportLine,
  TzReportReferences,
  TzTaxReport,
} from './lib/report';
