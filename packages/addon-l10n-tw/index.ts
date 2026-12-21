/**
 * Public Taiwan localization entry point: chart/tax data, chart-template
 * defaults, report structures and their pure reference helpers.
 * Implementation is private under lib/ (packages/README.md).
 *
 * There is no loader here: the ORM loading of the data files is out of scope
 * (see docs/diff/l10n-tw.md).
 */
export {
  TW_ACCOUNTS,
  TW_CITIES,
  TW_COUNTS,
  TW_FISCAL_POSITIONS,
  TW_PROVENANCE,
  TW_TAG_NAMES,
  TW_TAXES,
  TW_TAX_GROUPS,
} from './lib/bundle';
export type {
  TwAccountBundleRow,
  TwBundleCounts,
  TwBundleProvenance,
  TwBundleSettings,
  TwCityBundleRow,
  TwFiscalPositionBundleRow,
  TwRepartitionBundleRow,
  TwTaxBundleRow,
  TwTaxGroupBundleRow,
  TwTranslatedText,
} from './lib/bundle';
export { twChartTemplateDefaults } from './lib/template-defaults';
export type {
  TwChartTemplateDefaults,
  TwTemplateDefaultValue,
  TwTemplateFieldValues,
  TwTemplateRefModel,
} from './lib/template-defaults';
export { TW_COUNTRY_DEFAULTS, TW_CURRENCY_DEFAULTS } from './lib/settings';
export type { TwCountryDefaults, TwCurrencyDefaults } from './lib/settings';
export { TW_TAX_REPORTS, twTaxReport } from './lib/report';
export type {
  TwReportColumn,
  TwReportExpression,
  TwReportFoldability,
  TwReportLine,
  TwTaxReport,
} from './lib/report';
export {
  twAccountCodeTerms,
  twAggregationTermDetails,
  twAllReportReferences,
  twReportReferences,
  twTaxTagName,
  twUnmatchedTaxTags,
} from './lib/report-references';
export type {
  TwAccountCodeTerm,
  TwAggregationTerm,
  TwReportReferences,
  TwUnmatchedTaxTag,
} from './lib/report-references';
export { TwDataError } from './lib/errors';
export type { TwDataErrorCode } from './lib/errors';
