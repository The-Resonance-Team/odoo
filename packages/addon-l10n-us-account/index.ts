/**
 * Public United States accounting localization entry point: chart-template
 * defaults, tax jurisdiction decisions, parent-tax validation, zero-line
 * reporting and the tax report structure. Implementation is private under
 * lib/ (packages/README.md).
 */
export { US_DEFAULT_TAXES, US_STATE_DEFAULT_TAXES, usDefaultTaxes } from './lib/state-taxes';
export type { UsDefaultTaxes } from './lib/state-taxes';

export {
  UsTemplateDefaultError,
  usChartTemplateDefaults,
  usTransferAccountName,
} from './lib/template-defaults';
export type {
  UsChartTemplateDefaults,
  UsTemplateDefaultValue,
  UsTemplateFieldValues,
  UsTemplateRefModel,
  UsTemplateValidationData,
} from './lib/template-defaults';

export {
  US_JURISDICTION_TYPES,
  US_STATE_DOMAIN,
  usChildTaxContext,
  usChildTaxDomain,
  usCityContext,
  usCityDomain,
  usCountyContext,
  usCountyDomain,
  usJurisdictionOnchange,
  usParentTaxFieldVisible,
  usTaxJurisdictionVisibility,
} from './lib/jurisdiction';
export type {
  UsChildTaxContextSource,
  UsContext,
  UsDomain,
  UsJurisdictionRecord,
  UsJurisdictionResult,
  UsJurisdictionType,
  UsJurisdictionValues,
  UsTaxJurisdictionVisibility,
  UsTaxJurisdictionVisibilityInput,
} from './lib/jurisdiction';

export {
  US_PARENT_TAX_MESSAGES,
  UsParentTaxError,
  usParentTaxViolation,
  validateUsParentTax,
} from './lib/parent-tax';
export type { UsParentTaxLink, UsParentTaxViolation } from './lib/parent-tax';

export { keepsZeroTaxLine, zeroTaxLineGroupingKey } from './lib/zero-tax-line';
export type { UsZeroTaxLineTax } from './lib/zero-tax-line';

export { showIntermediaryBankBic } from './lib/partner-bank';

export {
  US_DIRECT_DEPOSIT_DEFAULT,
  US_DIRECT_DEPOSIT_MODULE,
  usDirectDepositSettingVisible,
} from './lib/settings';

export { US_TAX_REPORT } from './lib/report';
export type { UsReportColumn, UsTaxReport } from './lib/report';

export {
  US_ACCOUNTS,
  US_COUNTS,
  US_DEPRECIATION_MODELS,
  US_FISCAL_POSITIONS,
  US_PROVENANCE,
  US_TAXES,
  US_TAX_GROUPS,
} from './lib/bundle';
export type {
  UsAccountBundleRow,
  UsBundleCounts,
  UsBundleProvenance,
  UsDepreciationModelBundleRow,
  UsFiscalPositionBundleRow,
  UsRepartitionBundleRow,
  UsTaxBundleRow,
  UsTaxGroupBundleRow,
  UsTranslatedText,
} from './lib/bundle';
