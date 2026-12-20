/**
 * Public Colombia localization entry point: chart/tax bundle, DIAN partner
 * identification and chart-template defaults.
 * Implementation is private under lib/ (packages/README.md).
 */
export { CO_ACCOUNTS, CO_DEPRECIATION_MODELS, CO_TAXES, CO_TAX_GROUPS } from './lib/bundle';
export type {
  CoAccountBundleRow,
  CoDepreciationModelBundleRow,
  CoRepartitionBundleRow,
  CoTaxBundleRow,
  CoTaxGroupBundleRow,
} from './lib/bundle';
export type { CoTranslatedText } from './lib/types';

export {
  CO_ADDITIONAL_IDENTIFIERS_METADATA,
  CO_DIAN_CODES,
  CO_FOREIGN_ID_DIAN_CODE,
  CO_FOREIGN_VAT_DIAN_CODE,
  CO_NIT_DIAN_CODE,
  coAdditionalIdentifiersMetadata,
  coDianIdentification,
  coPortalAdditionalIdentifiersWhitelist,
} from './lib/dian';
export type {
  CoAdditionalIdentifierMetadata,
  CoDianIdentification,
  CoPortalCompany,
  CoPortalCountry,
  CoPreferredIdentifier,
} from './lib/dian';

export { coChartTemplateDefaults } from './lib/template-defaults';
export type {
  CoChartTemplateDefaults,
  CoTemplateDefaultValue,
  CoTemplateFieldValues,
  CoTemplateRefModel,
} from './lib/template-defaults';

export { CoLoadError } from './lib/errors';
export type { CoLoadErrorCode } from './lib/errors';
