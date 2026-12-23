/**
 * Public Colombia localization entry point: chart/tax bundle, DIAN partner
 * identification and chart-template defaults.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  CO_ACCOUNTS,
  CO_COUNTS,
  CO_DEPRECIATION_MODELS,
  CO_PROVENANCE,
  CO_TAXES,
  CO_TAX_GROUPS,
} from './lib/bundle';
export type {
  CoAccountBundleRow,
  CoBundleCounts,
  CoBundleProvenance,
  CoDepreciationModelBundleRow,
  CoRepartitionBundleRow,
  CoTaxBundleRow,
  CoTaxGroupBundleRow,
  CoTranslatedText,
} from './lib/bundle';

export {
  CO_ADDITIONAL_IDENTIFIERS_METADATA,
  CO_DIAN_CODES,
  CO_FOREIGN_ID_DIAN_CODE,
  CO_FOREIGN_VAT_DIAN_CODE,
  CO_NIT_DIAN_CODE,
} from './lib/partner-identifiers';
export type { CoIdentifierMetadata } from './lib/partner-identifiers';

export {
  coAllAdditionalIdentifiersMetadata,
  coDianCodeForIdentifier,
  coDianId,
  coPortalAdditionalIdentifiersWhitelist,
} from './lib/dian';
export type { CoDianId, CoLegalEntityIdentifierVals, CoPortalWhitelistArgs } from './lib/dian';

export { coChartTemplateDefaults } from './lib/template-defaults';
export type {
  CoChartTemplateDefaults,
  CoTemplateDefaultValue,
  CoTemplateFieldValues,
  CoTemplateRefModel,
} from './lib/template-defaults';

export { CoTemplateError } from './lib/errors';
export type { CoTemplateErrorCode } from './lib/errors';
