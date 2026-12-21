/**
 * Public Honduras localization entry point: chart data and the pure decisions
 * Odoo derives from it. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  HN_ACCOUNTS,
  HN_BUNDLE_COUNTS,
  HN_PROVENANCE,
  HN_TAXES,
  HN_TAX_GROUPS,
} from './lib/bundle';
export type {
  HnAccountBundleRow,
  HnBundleCounts,
  HnProvenance,
  HnRepartitionBundleRow,
  HnTaxBundleRow,
  HnTaxGroupBundleRow,
  HnTranslatedText,
} from './lib/bundle';

export { hnChartTemplateDefaults } from './lib/template-defaults';
export type {
  HnChartTemplateDefaults,
  HnTemplateDefaultValue,
  HnTemplateFieldValues,
  HnTemplateRefModel,
} from './lib/template-defaults';

export { HnTemplateError } from './lib/errors';
export type { HnTemplateErrorCode } from './lib/errors';

export {
  assertHnDefaultTaxTypes,
  hnExpectedTaxGroupXmlid,
  hnTaxPriceInclude,
  hnUseInTaxClosing,
  internalGroupOf,
} from './lib/decisions';
export type { HnCompanyPriceInclude } from './lib/decisions';

export { hnTaxAccountClosure, hnTemplateAccountClosure } from './lib/closure';

export {
  HN_CODE_DIGITS,
  hnAccountCodeFamily,
  hnMatchesAccountCodeFamily,
  padHnAccountCode,
} from './lib/codes';
