/**
 * Public Portugal localization entry point: chart/tax bundle data, chart
 * template defaults, the tax rounding policy and the VAT report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export { PT_ACCOUNTS, PT_COUNTS, PT_FISCAL_POSITIONS, PT_TAX_GROUPS, PT_TAXES } from './lib/bundle';
export type {
  PtAccountBundleRow,
  PtBundleCounts,
  PtFiscalPositionBundleRow,
  PtRepartitionBundleRow,
  PtTaxBundleRow,
  PtTaxGroupBundleRow,
  PtTranslatedText,
} from './lib/bundle';
export { PtDataError } from './lib/errors';
export type { PtDataErrorCode } from './lib/errors';
export { ptTaxRoundingMode } from './lib/rounding';
export type { PtRoundingMode } from './lib/rounding';
export {
  PT_TAX_REPORT,
  ptAggregationLineCodes,
  ptReportExpressions,
  ptReportLines,
  ptTaxTagNames,
} from './lib/report';
export type { PtReportColumn, PtReportExpression, PtReportLine, PtTaxReport } from './lib/report';
export { ptChartTemplateDefaults } from './lib/template-defaults';
export type {
  PtChartTemplateDefaults,
  PtTemplateDefaultValue,
  PtTemplateFieldValues,
  PtTemplateRefModel,
} from './lib/template-defaults';
