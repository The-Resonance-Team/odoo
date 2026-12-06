/**
 * Public United Kingdom localization entry point: deployment bundle + loader.
 * Implementation is private under lib/ (packages/README.md).
 */
export { loadUkTaxes, ukTaxAccountClosure } from './lib/loader';
export type { UkLoadCounts, UkLoadRequest, UkLoadResult } from './lib/loader';
export { UkLoadError } from './lib/errors';
export type { UkLoadErrorCode } from './lib/errors';
export {
  UK_ACCOUNTS,
  UK_COUNTS,
  UK_COUNTRY_GROUPS,
  UK_FISCAL_POSITIONS,
  UK_PROVENANCE,
  UK_TAG_NAMES,
  UK_TAXES,
  UK_TAX_GROUPS,
} from './lib/bundle';
export type {
  UkAccountBundleRow,
  UkBundleCounts,
  UkCountryGroupBundleRow,
  UkFiscalPositionBundleRow,
  UkRepartitionBundleRow,
  UkTaxBundleRow,
  UkTaxGroupBundleRow,
  UkTranslatedText,
} from './lib/bundle';
