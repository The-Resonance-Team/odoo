/**
 * Public Malta localization entry point: chart bundle, template defaults,
 * VAT report structure and the 1.1 tax-grid migration plan.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  MT_ACCOUNTS,
  MT_COUNTS,
  MT_FISCAL_POSITIONS,
  MT_PROVENANCE,
  MT_REPORT_COUNTS,
  MT_TAG_NAMES,
  MT_TAXES,
  MT_TAX_GROUPS,
} from './lib/bundle';
export type {
  MtAccountBundleRow,
  MtBundleCounts,
  MtFiscalPositionBundleRow,
  MtRepartitionBundleRow,
  MtReportCounts,
  MtTaxBundleRow,
  MtTaxGroupBundleRow,
  MtTranslatedText,
} from './lib/bundle';
export { mtChartTemplateDefaults } from './lib/template-defaults';
export type {
  MtChartTemplateDefaults,
  MtTemplateDefaultValue,
  MtTemplateFieldValues,
  MtTemplateRefModel,
} from './lib/template-defaults';
export { MT_TAX_REPORT } from './lib/report';
export type {
  MtReportColumn,
  MtReportExpression,
  MtReportFoldability,
  MtReportLine,
  MtReportReferences,
  MtTaxReport,
} from './lib/report';
export {
  MT_MIGRATION_TAG_NAMES,
  MT_TAG_REPLACEMENTS,
  mtApplicableTagReplacements,
  mtMigrationTaxSelections,
} from './lib/migration';
export type {
  MtAppliedTagReplacement,
  MtMigrationAvailability,
  MtMigrationTaxSelection,
  MtTagReplacement,
} from './lib/migration';
export { MtDataError } from './lib/errors';
export type { MtDataErrorCode } from './lib/errors';
