/**
 * Public Ukraine localization entry point: deployment bundle + chart-template
 * defaults. Implementation is private under lib/ (packages/README.md).
 */
export {
  UA_ACCOUNTS,
  UA_ACCOUNT_TAGS,
  UA_COUNTS,
  UA_PROVENANCE,
  UA_TAXES,
  UA_TAX_GROUPS,
} from './lib/bundle';
export type {
  UaAccountBundleRow,
  UaAccountTagBundleRow,
  UaBundleCounts,
  UaProvenance,
  UaRepartitionBundleRow,
  UaTaxBundleRow,
  UaTaxGroupBundleRow,
  UaTranslatedText,
} from './lib/bundle';
export { UA_TEMPLATE_NAME, uaChartTemplateDefaults } from './lib/defaults';
export type {
  UaChartTemplateDefaults,
  UaTemplateDefaultValue,
  UaTemplateFieldValues,
  UaTemplateRefModel,
} from './lib/defaults';
export { UaChartError } from './lib/errors';
export type { UaChartErrorCode } from './lib/errors';
export { uaTaxAccountClosure } from './lib/closure';
