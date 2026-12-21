/**
 * Public Guatemala localization entry point: chart data bundle, chart
 * template defaults, CUI validation and partner identifier helpers.
 * Implementation is private under lib/ (packages/README.md).
 */
export { GtError } from './lib/errors';
export type { GtErrorCode } from './lib/errors';
export { GT_CUI_RE, isValidGtCui, validateGtCui } from './lib/cui';
export {
  GT_ADDITIONAL_IDENTIFIERS_METADATA,
  gtPortalAdditionalIdentifiersWhitelist,
  mergeGtAdditionalIdentifiersMetadata,
} from './lib/identifiers';
export type { GtIdentifierMetadata, GtPortalWhitelistInput } from './lib/identifiers';
export {
  GT_ACCOUNTS,
  GT_COUNTS,
  GT_DEPRECIATION_MODELS,
  GT_PROVENANCE,
  GT_TAXES,
  GT_TAX_GROUPS,
} from './lib/bundle';
export type {
  GtAccountBundleRow,
  GtBundleCounts,
  GtDepreciationModelBundleRow,
  GtRepartitionBundleRow,
  GtTaxBundleRow,
  GtTaxGroupBundleRow,
  GtTranslatedText,
} from './lib/bundle';
export { gtChartTemplateDefaults } from './lib/template-defaults';
export type {
  GtChartTemplateDefaults,
  GtTemplateDefaultValue,
  GtTemplateFieldValues,
  GtTemplateRefModel,
} from './lib/template-defaults';
