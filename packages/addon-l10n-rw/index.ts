/**
 * Public Rwanda localization entry point: chart template defaults, the
 * chart/tax deployment bundle and the tax report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export { rwChartTemplateDefaults } from './lib/template-defaults';
export type {
  RwChartTemplateDefaults,
  RwTemplateDefaultValue,
  RwTemplateFieldValues,
  RwTemplateRefModel,
} from './lib/template-defaults';
export { RwTemplateError } from './lib/errors';
export type { RwTemplateErrorCode } from './lib/errors';
export {
  RW_ACCOUNTS,
  RW_BUNDLE_COUNTS,
  RW_FISCAL_POSITIONS,
  RW_PROVENANCE,
  RW_TAG_NAMES,
  RW_TAXES,
  RW_TAX_GROUPS,
} from './lib/bundle';
export type {
  RwAccountBundleRow,
  RwBundleCounts,
  RwFiscalPositionBundleRow,
  RwProvenance,
  RwRepartitionBundleRow,
  RwTaxBundleRow,
  RwTaxGroupBundleRow,
  RwTranslatedText,
} from './lib/bundle';
export { RW_REPORT_COUNTS, RW_TAX_REPORT } from './lib/report';
export type {
  RwReportColumn,
  RwReportCounts,
  RwReportExpression,
  RwReportFoldability,
  RwReportLine,
  RwReportReferences,
  RwTaxReport,
} from './lib/report';
