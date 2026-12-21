/**
 * Public Kazakhstan localization entry point: chart/tax bundle, chart
 * template defaults and the Form 300.00 report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  KZ_ACCOUNTS,
  KZ_FISCAL_POSITIONS,
  KZ_TAG_NAMES,
  KZ_TAXES,
  KZ_TAX_GROUPS,
} from './lib/bundle';
export type {
  KzAccountBundleRow,
  KzFiscalPositionBundleRow,
  KzRepartitionBundleRow,
  KzTaxBundleRow,
  KzTaxGroupBundleRow,
  KzTranslatedText,
} from './lib/bundle';

export { KZ_TAX_REPORT } from './lib/report';
export type {
  KzReportColumn,
  KzReportExpression,
  KzReportFoldability,
  KzReportLine,
  KzReportReferences,
  KzTaxReport,
} from './lib/report';

export { aggregationTerms, taxTagName } from './lib/formula';

export { kzAccountCode, kzChartTemplateDefaults } from './lib/chart';
export type {
  KzChartTemplateDefaults,
  KzTemplateDefaultValue,
  KzTemplateFieldValues,
  KzTemplateRefModel,
} from './lib/chart';
export { KzTemplateError } from './lib/errors';
export type { KzTemplateErrorCode } from './lib/errors';

export { auditKzReport } from './lib/audit';
export type { KzReportAudit } from './lib/audit';

export {
  kzFiscalPositionTaxMap,
  kzTaxAccountXmlids,
  kzTaxesByTagName,
  kzTaxesForFiscalPosition,
} from './lib/taxes';
