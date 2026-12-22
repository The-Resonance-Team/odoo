/**
 * Public Mauritania localization entry point: chart/tax bundle, chart template
 * defaults and tax report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  MR_ACCOUNTS,
  MR_COUNTS,
  MR_DEPRECIATION_MODELS,
  MR_FISCAL_POSITIONS,
  MR_PROVENANCE,
  MR_TAG_NAMES,
  MR_TAXES,
  MR_TAX_GROUPS,
} from './lib/bundle';
export type {
  MrAccountBundleRow,
  MrBundleCounts,
  MrDepreciationModelBundleRow,
  MrFiscalPositionBundleRow,
  MrRepartitionBundleRow,
  MrTaxBundleRow,
  MrTaxGroupBundleRow,
  MrTranslatedText,
} from './lib/bundle';
export { MrLoadError } from './lib/errors';
export type { MrLoadErrorCode } from './lib/errors';
export { MR_CODE_DIGITS, mrAccountCode, mrChartTemplateDefaults } from './lib/template-defaults';
export type {
  MrChartTemplateDefaults,
  MrTemplateDefaultValue,
  MrTemplateFieldValues,
  MrTemplateRefModel,
} from './lib/template-defaults';
export { mrFiscalPositionTaxMap } from './lib/positions';
export type { MrFiscalPositionTaxMap } from './lib/positions';
export { MR_TAX_REPORT } from './lib/report';
export type {
  MrReportColumn,
  MrReportExpression,
  MrReportFoldability,
  MrReportLine,
  MrReportReferences,
  MrTaxReport,
} from './lib/report';
