/**
 * Public Gabon localization entry point: chart-template defaults, the
 * chart/tax deployment bundle and the VAT report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export { GA_CHART_TEMPLATES, gaChartTemplateDefaults } from './lib/template-defaults';
export type {
  GaChartTemplateData,
  GaChartTemplateDefaults,
  GaCompanyTemplateValues,
} from './lib/template-defaults';
export { GA_TAX_BUNDLE, gaChartBundle, gaTax, gaTaxTagNames } from './lib/bundle';
export type {
  GaChartBundle,
  GaChartCounts,
  GaFiscalPositionBundleRow,
  GaRepartitionBundleRow,
  GaTaxBundle,
  GaTaxBundleRow,
  GaTaxGroupBundleRow,
} from './lib/bundle';
export { GA_TAX_REPORT, gaReportLineByCode, gaReportTagNames } from './lib/report';
export type {
  GaReportColumn,
  GaReportExpression,
  GaReportFoldability,
  GaReportLine,
  GaReportReferences,
  GaTaxReport,
} from './lib/report';
export type { GaChartName, GaTranslatedText } from './lib/types';
