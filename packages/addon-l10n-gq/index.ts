/**
 * Public Equatorial Guinea localization entry point: chart/tax bundle, VAT
 * report structure and chart-template defaults.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  GQ_BUNDLE,
  GQ_PROVENANCE,
  GQ_SYSCEBNL_BUNDLE,
  GQ_TEMPLATE_CODES,
  gqTemplateBundle,
} from './lib/bundle';
export type {
  GqBundleProvenance,
  GqFiscalPositionBundleRow,
  GqRepartitionBundleRow,
  GqTaxBundleRow,
  GqTaxGroupBundleRow,
  GqTemplateBundle,
  GqTemplateCode,
  GqTranslatedText,
} from './lib/bundle';
export { GQ_TAX_REPORT } from './lib/report';
export type {
  GqReportColumn,
  GqReportExpression,
  GqReportFoldability,
  GqReportLine,
  GqReportReferences,
  GqTaxReport,
} from './lib/report';
export { gqChartTemplateDefaults } from './lib/template-defaults';
export type {
  GqAccountTemplateSource,
  GqChartTemplateDefaults,
  GqTemplateDefaultValue,
  GqTemplateFieldValues,
  GqTemplateRefModel,
} from './lib/template-defaults';
export { GqPortError } from './lib/errors';
export type { GqPortErrorCode } from './lib/errors';
