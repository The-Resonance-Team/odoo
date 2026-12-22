/**
 * Public Togo localization entry point: chart templates, tax data and the VAT
 * report structure. Implementation is private under lib/ (packages/README.md).
 */
export { TG_CHART, TG_SYSCEBNL_CHART, tgChart } from './lib/chart';
export type {
  TgAccountSource,
  TgChart,
  TgChartCode,
  TgCompanyDefaults,
  TgParentChartCode,
} from './lib/chart';
export { TgChartError } from './lib/errors';
export type { TgChartErrorCode } from './lib/errors';
export { tgAutoFiscalPosition, tgFiscalPositionTaxMap } from './lib/fiscal-position-behavior';
export { TG_TAX_REPORT, tgReportLine } from './lib/report';
export type {
  TgReportColumn,
  TgReportEngine,
  TgReportExpression,
  TgReportFoldability,
  TgReportLine,
  TgReportReferences,
  TgTaxReport,
} from './lib/report';
export type {
  TgFiscalPositionRow,
  TgTaxGroupRow,
  TgTaxRepartitionRow,
  TgTaxRow,
  TgTranslatedText,
} from './lib/types';
