/**
 * Public Georgia localization entry point: chart data, chart-template
 * defaults and the VAT Report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  GE_ACCOUNTS,
  GE_COUNTRY_CODE,
  GE_FISCAL_COUNTRY_XMLID,
  GE_FISCAL_POSITIONS,
  GE_PROVENANCE,
  GE_TAG_NAMES,
  GE_TAXES,
  GE_TAX_GROUPS,
  geBundleCounts,
} from './lib/bundle';
export type {
  GeAccountBundleRow,
  GeBundleCounts,
  GeFiscalPositionBundleRow,
  GeRepartitionBundleRow,
  GeTaxBundleRow,
  GeTaxGroupBundleRow,
  GeTranslatedText,
} from './lib/bundle';
export { geChartTemplateDefaults } from './lib/template-defaults';
export type {
  GeChartTemplateDefaults,
  GeTemplateDefaultValue,
  GeTemplateFieldValues,
  GeTemplateRefModel,
} from './lib/template-defaults';
export { GE_TAX_REPORT } from './lib/report';
export type {
  GeReportColumn,
  GeReportExpression,
  GeReportFoldability,
  GeReportLine,
  GeReportReferences,
  GeTaxReport,
} from './lib/report';
export { GeDataError } from './lib/errors';
export type { GeDataErrorCode } from './lib/errors';
