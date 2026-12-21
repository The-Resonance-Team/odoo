/**
 * Public Algeria localization entry point: chart/tax bundle, tax report
 * structure and chart-template defaults. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  DZ_ACCOUNTS,
  DZ_COUNTS,
  DZ_FISCAL_POSITIONS,
  DZ_PROVENANCE,
  DZ_TAG_NAMES,
  DZ_TAXES,
  DZ_TAX_GROUPS,
} from './lib/bundle';
export type {
  DzAccountBundleRow,
  DzBundleCounts,
  DzFiscalPositionBundleRow,
  DzRepartitionBundleRow,
  DzTaxBundleRow,
  DzTaxGroupBundleRow,
  DzTranslatedText,
} from './lib/bundle';

export { DZ_TAX_REPORT } from './lib/report';
export type {
  DzReportColumn,
  DzReportExpression,
  DzReportFoldability,
  DzReportLine,
  DzReportReferences,
  DzTaxReport,
} from './lib/report';

export { dzChartTemplateDefaults } from './lib/template-defaults';
export type {
  DzChartTemplateDefaults,
  DzTemplateDefaultValue,
  DzTemplateFieldValues,
  DzTemplateRefModel,
} from './lib/template-defaults';

export { DZ_CODE_DIGITS, dzAccountCode } from './lib/account-code';

export { DzError } from './lib/errors';
export type { DzErrorCode } from './lib/errors';
