/**
 * Public Pakistan localization entry point: pure chart data, chart-template
 * defaults, identifier validation and e-invoicing decisions.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  PK_ACCOUNTS,
  PK_COUNTS,
  PK_DEPRECIATION_MODELS,
  PK_PROVENANCE,
  PK_TAXES,
  PK_TAX_GROUPS,
} from './lib/bundle';
export type {
  PkAccountBundleRow,
  PkBundleCounts,
  PkDepreciationModelBundleRow,
  PkRepartitionBundleRow,
  PkTaxBundleRow,
  PkTaxGroupBundleRow,
  PkTranslatedText,
} from './lib/bundle';

export { PK_COUNTRY_CODE, PK_COUNTRY_XMLID, PK_VAT_LABEL, isPkCountry } from './lib/country';

export { PkError } from './lib/errors';
export type { PkErrorCode } from './lib/errors';

export {
  PK_CN_RE,
  PK_CONSUMER_IDENTIFICATION,
  PK_VAT_RE,
  checkPkVat,
  pkAdditionalIdentifiersMetadata,
  validatePkConsumerId,
} from './lib/identifiers';
export type { PkAdditionalIdentifierMetadata } from './lib/identifiers';

export {
  PK_ACCOUNT_CONFIG_ACTION_XMLID,
  PK_EDI_ACTIVATE_ACTION_XMLID,
  PK_EDI_MODULE,
  PK_IAP_ENDPOINT,
  pkEdiActivationAction,
  pkIapEndpointHostname,
  pkIapRefreshError,
  pkOnboardingDecision,
} from './lib/edi';
export type { PkEdiActivationAction, PkOnboardingDecision, PkOnboardingInput } from './lib/edi';

export { pkTaxProduct } from './lib/product-values';
export type { PkProductLike } from './lib/product-values';

export { pkAccountParentXmlid, pkChartTemplateDefaults } from './lib/template-defaults';
export type {
  PkChartTemplateDefaults,
  PkTemplateDefaultValue,
  PkTemplateFieldValues,
  PkTemplateRefModel,
} from './lib/template-defaults';
