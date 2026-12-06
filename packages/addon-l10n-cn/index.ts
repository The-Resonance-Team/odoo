/**
 * Public China localization entry point: deployment bundle + loader.
 * Implementation is private under lib/ (packages/README.md).
 */
export { loadCnTaxes, cnTaxAccountClosure } from './lib/loader';
export type { CnLoadCounts, CnLoadRequest, CnLoadResult } from './lib/loader';
export { CnLoadError } from './lib/errors';
export type { CnLoadErrorCode } from './lib/errors';
export {
  CN_ACCOUNTS,
  CN_COUNTS,
  CN_FISCAL_POSITIONS,
  CN_PROVENANCE,
  CN_TAG_NAMES,
  CN_TAXES,
  CN_TAX_GROUPS,
} from './lib/bundle';
export type {
  CnAccountBundleRow,
  CnBundleCounts,
  CnFiscalPositionBundleRow,
  CnRepartitionBundleRow,
  CnTaxBundleRow,
  CnTaxGroupBundleRow,
  CnTranslatedText,
} from './lib/bundle';
