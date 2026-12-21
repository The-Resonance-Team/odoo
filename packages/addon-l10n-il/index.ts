/**
 * Public Israel localization entry point: the chart data, the chart-template
 * defaults and the VAT report structure. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  IL_ACCOUNTS,
  IL_ACCOUNT_TAGS,
  IL_COUNTS,
  IL_FISCAL_POSITIONS,
  IL_PROVENANCE,
  IL_TAXES,
  IL_TAX_GROUPS,
  IL_TAX_TAG_NAMES,
} from './lib/bundle';
export type {
  IlAccountBundleRow,
  IlAccountTagBundleRow,
  IlBundleCounts,
  IlBundleProvenance,
  IlFiscalPositionBundleRow,
  IlRepartitionBundleRow,
  IlTaxBundleRow,
  IlTaxGroupBundleRow,
  IlTranslatedText,
} from './lib/bundle';
export { ilChartTemplateDefaults } from './lib/template-defaults';
export type {
  IlChartTemplateDefaults,
  IlTemplateDefaultValue,
  IlTemplateFieldValues,
  IlTemplateRefModel,
} from './lib/template-defaults';
export { IlTemplateError } from './lib/errors';
export type { IlTemplateErrorCode } from './lib/errors';
export { IL_REPORT_PROVENANCE, IL_TAX_REPORT } from './lib/report';
export type {
  IlReportColumn,
  IlReportExpression,
  IlReportFoldability,
  IlReportLine,
  IlReportProvenance,
  IlReportReferences,
  IlTaxReport,
} from './lib/report';
