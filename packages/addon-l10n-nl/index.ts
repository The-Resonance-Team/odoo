/**
 * Public Dutch localization entry point: chart data, VAT report structure,
 * chart-template defaults, partner identifiers and chart hooks.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  NL_ACCOUNTS,
  NL_ACCOUNT_TAGS,
  NL_COUNTRY_GROUP,
  NL_COUNTS,
  NL_FISCAL_POSITIONS,
  NL_PROVENANCE,
  NL_TAXES,
  NL_TAX_GROUPS,
} from './lib/bundle';
export type {
  NlAccountBundleRow,
  NlAccountTagBundleRow,
  NlChartCounts,
  NlCountryGroupBundleRow,
  NlFiscalPositionAccountMapping,
  NlFiscalPositionBundleRow,
  NlProvenance,
  NlRepartitionBundleRow,
  NlTaxBundleRow,
  NlTaxGroupBundleRow,
  NlTranslatedText,
} from './lib/types';

export {
  flattenNlTaxReportLines,
  nlAggregationTerms,
  NL_REPORT_COUNTS,
  NL_TAX_REPORT,
  nlTaxReportLine,
  nlTaxTagExpressions,
} from './lib/report';
export type { NlFlatReportLine, NlTaxTagExpression } from './lib/report';
export type {
  NlReportColumn,
  NlReportCounts,
  NlReportExpression,
  NlReportFoldability,
  NlReportLine,
  NlTaxReport,
} from './lib/report-types';
export { parseNlAggregationFormula } from './lib/report-formula';
export type { NlAggregationTerm } from './lib/report-formula';

export { normalizeNlTaxTagName, parseNlTaxTagFormula } from './lib/tax-tag-name';
export type { NlTaxTagFormula } from './lib/tax-tag-name';

export { nlChartTemplateDefaults } from './lib/template-defaults';
export type {
  NlChartTemplateDefaults,
  NlTemplateDefaultValue,
  NlTemplateFieldValues,
  NlTemplateRefModel,
} from './lib/template-defaults';
export { NlDataError } from './lib/errors';
export type { NlDataErrorCode } from './lib/errors';

export {
  nlObPlaceholderMetadata,
  nlSbrObNumber,
  NL_ADDITIONAL_IDENTIFIERS_METADATA,
  NL_IDENTIFIERS_METADATA,
  NL_TIN_METADATA,
  nlVatWithoutPrefix,
  normalizeNlIdentifier,
  setNlSbrObNumber,
  validateNlIdentifier,
} from './lib/partner-identifiers';
export type {
  NlAdditionalIdentifiers,
  NlIdentifierKey,
  NlIdentifierMetadata,
  NlIdentifierMetadataMap,
  NlIdentifierValidation,
  NlObMetadataEntry,
} from './lib/partner-identifiers';

export {
  NL_CASH_TAG_XMLID,
  NL_CHART_TEMPLATE_CODE,
  nlLiquidityAccountVals,
  nlPostLoadCashTagFields,
} from './lib/chart-hooks';
export type {
  NlAccountTagCommand,
  NlCashTagCompanyField,
  NlLiquidityAccountValsInput,
} from './lib/chart-hooks';
