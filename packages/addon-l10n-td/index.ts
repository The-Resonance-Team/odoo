/**
 * Public Chad localization entry point: the l10n_td deployment bundle as pure data.
 * Implementation is private under lib/ (packages/README.md).
 */
export { tdChartTemplateDefaults, tdSyscebnlChartTemplateDefaults } from './lib/chart-templates';
export { TdDataError } from './lib/errors';
export type { TdDataErrorCode } from './lib/errors';
export { TD_FISCAL_POSITIONS, TD_SYSCEBNL_FISCAL_POSITIONS } from './lib/fiscal-positions';
export { TD_TAX_REPORT } from './lib/report';
export { reportExpressionReferences } from './lib/report-references';
export type { TdReportReferences } from './lib/report-references';
export type {
  TdReportColumn,
  TdReportEngine,
  TdReportExpression,
  TdReportLine,
  TdTaxReport,
} from './lib/report-types';
export { taxTagNames } from './lib/tags';
export { TD_TAX_GROUPS, TD_SYSCEBNL_TAX_GROUPS } from './lib/tax-groups';
export { TD_SYSCEBNL_TAXES } from './lib/taxes-syscebnl';
export { TD_TAXES } from './lib/taxes-td';
export type {
  TdChartTemplateDefaults,
  TdCompanyDefaults,
  TdFiscalPosition,
  TdRepartitionLine,
  TdTax,
  TdTaxGroup,
  TdTranslatedText,
} from './lib/types';
