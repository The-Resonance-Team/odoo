/**
 * Public South Africa localization entry point: chart template defaults,
 * template data and the VAT tax report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export { ZA_ACCOUNTS, ZA_TAG_NAMES, ZA_TAX_GROUPS, ZA_TAXES } from './lib/bundle';
export type {
  ZaAccountBundleRow,
  ZaRepartitionBundleRow,
  ZaTaxBundleRow,
  ZaTaxGroupBundleRow,
  ZaTranslatedText,
} from './lib/bundle';
export { zaChartTemplateDefaults } from './lib/template-defaults';
export type {
  ZaChartTemplateDefaults,
  ZaTemplateDefaultValue,
  ZaTemplateFieldValues,
  ZaTemplateRefModel,
} from './lib/template-defaults';
export { ZaTemplateError } from './lib/errors';
export type { ZaTemplateErrorCode } from './lib/errors';
export { ZA_TAX_REPORT } from './lib/report';
export type {
  ZaReportColumn,
  ZaReportExpression,
  ZaReportFoldability,
  ZaReportLine,
  ZaReportReferences,
  ZaTaxReport,
} from './lib/report';
