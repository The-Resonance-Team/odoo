/**
 * Public Cambodia localization entry point: chart/tax bundle, chart-template
 * defaults and KHQR helpers. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  KH_ACCOUNTS,
  KH_COUNTS,
  KH_FISCAL_POSITIONS,
  KH_PROVENANCE,
  KH_TAG_NAMES,
  KH_TAXES,
  KH_TAX_GROUPS,
} from './lib/bundle';
export type {
  KhAccountBundleRow,
  KhBundleCounts,
  KhFiscalPositionBundleRow,
  KhRepartitionBundleRow,
  KhTaxBundleRow,
  KhTaxGroupBundleRow,
  KhTranslatedText,
} from './lib/bundle';
export { KhTemplateError } from './lib/errors';
export type { KhTemplateErrorCode } from './lib/errors';
export { khChartTemplateDefaults } from './lib/template-defaults';
export type {
  KhChartTemplateDefaults,
  KhTemplateDefaultValue,
  KhTemplateFieldValues,
  KhTemplateRefModel,
} from './lib/template-defaults';
export {
  buildKhEmvQrPayload,
  KH_PROXY_TYPES,
  KH_PROXY_TYPE_SET,
  KHQR_EXPIRY_MS,
  khAdditionalDataField,
  khMerchantAccountInfo,
  khMerchantCategoryCode,
  khQrCodeValsList,
  khTimestampField,
} from './lib/khqr';
export type { KhEmvQrInput, KhPartnerBank, KhProxyType, KhQrCurrency } from './lib/khqr';
export {
  checkKhProxy,
  checkKhQrCode,
  countryProxyKeys,
  displayQrSetting,
  emvQrCodeName,
  khQrErrorMessage,
} from './lib/bank';
export type { KhProxyInput, KhQrCheckInput } from './lib/bank';
