/**
 * Public Qatar localization entry point: chart template defaults, account
 * template data and account hierarchy helpers.
 * Implementation is private under lib/ (packages/README.md).
 */
export { QA_ACCOUNTS, QA_COUNTS, QA_PROVENANCE } from './lib/bundle';
export type { QaAccountBundleRow, QaBundleCounts, QaTranslatedText } from './lib/bundle';
export {
  QA_CODE_DIGITS,
  QA_COUNTRY_CODE,
  QA_COUNTRY_XMLID,
  QA_MODULE,
  QA_TEMPLATE_CODE,
} from './lib/template';
export { qaAccountAncestors, qaAccountCode, qaAccountPath, qaAccountRow } from './lib/accounts';
export { QaTemplateError } from './lib/errors';
export type { QaTemplateErrorCode } from './lib/errors';
export { qaChartTemplateDefaults, qaTemplateAccountClosure } from './lib/template-defaults';
export type {
  QaChartTemplateDefaults,
  QaTemplateDefaultValue,
  QaTemplateFieldValues,
  QaTemplateRefModel,
} from './lib/template-defaults';
