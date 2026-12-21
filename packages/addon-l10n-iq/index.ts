/**
 * Public Iraq localization entry point: chart-template defaults and the
 * account/tax bundle as pure data. Implementation is private under lib/
 * (packages/README.md). The ORM loading of the CSV data, views, reports and
 * demo data stay out of scope in docs/diff/l10n-iq.md.
 */
export { IQ_ACCOUNTS, IQ_COUNTS, IQ_PROVENANCE, IQ_TAXES, IQ_TAX_GROUPS } from './lib/bundle';
export type {
  IqAccountBundleRow,
  IqBundleCounts,
  IqRepartitionBundleRow,
  IqTaxBundleRow,
  IqTaxGroupBundleRow,
  IqTranslatedText,
} from './lib/bundle';

export { iqChartTemplateDefaults } from './lib/template-defaults';
export type {
  IqChartTemplateDefaults,
  IqTemplateDefaultValue,
  IqTemplateFieldValues,
  IqTemplateRefModel,
} from './lib/template-defaults';

export { IQ_CODE_DIGITS, iqAccountCode, normalizeIqAccountCode } from './lib/accounts';
export { iqAccountClosure, iqTaxAccountClosure } from './lib/closure';

export { IqLocalizationError } from './lib/errors';
export type { IqLocalizationErrorCode } from './lib/errors';
