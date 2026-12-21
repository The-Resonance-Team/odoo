/**
 * Public Hong Kong localization entry point: the pure l10n_hk behavior.
 * Implementation is private under lib/ (packages/README.md).
 */
export { HkPortError } from './lib/errors';
export type { HkPortErrorCode } from './lib/errors';

export {
  HK_ACCOUNTS,
  HK_COUNTS,
  HK_DEPRECIATION_MODELS,
  HK_PROVENANCE,
  HK_TAGS,
} from './lib/bundle';
export type {
  HkAccountBundleRow,
  HkBundleCounts,
  HkBundleProvenance,
  HkDepreciationModelBundleRow,
  HkTagBundleRow,
  HkTranslatedText,
} from './lib/bundle';

export {
  HK_ACCOUNT_PARENT_XMLIDS,
  hkAccountParentXmlid,
  hkChartTemplateDefaults,
} from './lib/template-defaults';
export type {
  HkChartTemplateDefaults,
  HkTemplateDefaultValue,
  HkTemplateFieldValues,
  HkTemplateRefModel,
} from './lib/template-defaults';

export type { HkEmvQrInput, HkPartnerBank, HkQrCheckInput, HkQrCurrency } from './lib/fps';
export {
  buildHkEmvQrPayload,
  checkHkProxy,
  checkHkQrCode,
  countryProxyKeys,
  displayQrSetting,
  emvQrCodeName,
  hkAdditionalDataField,
  hkMerchantAccountInfo,
  hkQrErrorMessage,
} from './lib/fps';
