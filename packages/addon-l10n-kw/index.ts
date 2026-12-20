/**
 * Public Kuwait localization entry point: chart bundle, account-code
 * normalization and chart-template defaults.
 * Implementation is private under lib/ (packages/README.md).
 */
export { KW_ACCOUNTS, KW_COUNTS, KW_PROVENANCE } from './lib/bundle';
export type {
  KwAccountBundleRow,
  KwBundleCounts,
  KwBundleProvenance,
  KwTranslatedText,
} from './lib/bundle';
export { KW_CODE_DIGITS, kwAccountCode } from './lib/account-code';
export { kwChartTemplateDefaults } from './lib/template-defaults';
export type {
  KwChartTemplateDefaults,
  KwTemplateDefaultValue,
  KwTemplateFieldValues,
  KwTemplateRefModel,
} from './lib/template-defaults';
export { KwTemplateError } from './lib/errors';
export type { KwTemplateErrorCode } from './lib/errors';
