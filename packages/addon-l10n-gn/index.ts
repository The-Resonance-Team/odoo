/**
 * Public Guinea localization entry point: chart/tax bundle, VAT report
 * structure, chart-template defaults and the fiscal-position decision.
 * Implementation is private under lib/ (packages/README.md).
 */
export { GN_CHARTS, GN_COUNTS, GN_FISCAL_COUNTRY_CODE } from './lib/bundle';
export type {
  GnChartBundle,
  GnChartCounts,
  GnFiscalPositionDefinition,
  GnRepartitionLineDefinition,
  GnTaxDefinition,
  GnTaxGroupDefinition,
  GnTemplateCode,
  GnTranslatedText,
} from './lib/bundle';
export { GN_VAT_REPORT, verifyGnTaxReport } from './lib/report';
export type {
  GnReportColumn,
  GnReportExpression,
  GnReportFoldability,
  GnReportIssue,
  GnReportIssueCode,
  GnReportLine,
  GnReportReferences,
  GnTaxReport,
} from './lib/report';
export { gnSyscebnlTemplateDefaults, gnTemplateDefaults } from './lib/template-defaults';
export type {
  GnAccountSource,
  GnChartTemplateDefaults,
  GnTemplateDefaultValue,
  GnTemplateFieldValues,
  GnTemplateRefModel,
} from './lib/template-defaults';
export { gnFiscalPositionFor } from './lib/fiscal-position';
export type { GnPartnerLocation } from './lib/fiscal-position';
export { GnDataError } from './lib/errors';
export type { GnDataErrorCode } from './lib/errors';
