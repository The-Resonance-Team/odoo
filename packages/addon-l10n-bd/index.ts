/**
 * Public Bangladesh localization entry point: chart/tax data and the pure
 * template mappings of l10n_bd. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  BD_ACCOUNTS,
  BD_ACCOUNT_TAGS,
  BD_COUNTS,
  BD_DEPRECIATION_MODELS,
  BD_PROVENANCE,
  BD_TAXES,
  BD_TAX_GROUPS,
} from './lib/bundle';
export type {
  BdAccountBundleRow,
  BdAccountTagBundleRow,
  BdBundleCounts,
  BdDepreciationModelBundleRow,
  BdRepartitionBundleRow,
  BdTaxBundleRow,
  BdTaxGroupBundleRow,
  BdTranslatedText,
} from './lib/bundle';

export {
  BD_ACCOUNT_PARENT_XMLID_BY_CODE_PREFIX,
  bdAccountParentXmlid,
  bdChartTemplateDefaults,
} from './lib/template-defaults';
export type {
  BdChartTemplateDefaults,
  BdTemplateDefaultValue,
  BdTemplateFieldValues,
  BdTemplateRefModel,
} from './lib/template-defaults';
export { BdTemplateError } from './lib/errors';
export type { BdTemplateErrorCode } from './lib/errors';

export { bdWithholdingTaxDemoTax, bdWithholdingTaxGroupDemo } from './lib/demo';
export type { BdDemoRepartitionLine, BdDemoTax } from './lib/demo';

export { BD_CODE_DIGITS, bdAccountCode, bdAccountValues } from './lib/accounts';
export type { BdAccountValues } from './lib/accounts';

export { bdCompanyXmlid, bdRefCandidates } from './lib/xmlid';
