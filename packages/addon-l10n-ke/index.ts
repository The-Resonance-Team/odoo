/**
 * Public Kenya localization entry point: chart/report data and the pure
 * model behavior of l10n_ke. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  KE_ACCOUNTS,
  KE_COUNTS,
  KE_FISCAL_POSITIONS,
  KE_ITEM_CODES,
  KE_PROVENANCE,
  KE_TAG_NAMES,
  KE_TAXES,
  KE_TAX_GROUPS,
} from './lib/bundle';
export type {
  KeAccountBundleRow,
  KeBundleCounts,
  KeBundleProvenance,
  KeFiscalPositionBundleRow,
  KeItemCodeBundleRow,
  KeRepartitionBundleRow,
  KeTaxBundleRow,
  KeTaxGroupBundleRow,
  KeTranslatedText,
} from './lib/bundle';

export { keChartTemplateDefaults } from './lib/template-defaults';
export type {
  KeChartTemplateDefaults,
  KeTemplateDefaultValue,
  KeTemplateFieldValues,
  KeTemplateRefModel,
} from './lib/template-defaults';
export { KeTemplateError } from './lib/errors';
export type { KeTemplateErrorCode } from './lib/errors';

export {
  KE_ITEM_CODE_FILTERS,
  KE_ITEM_CODE_GROUP_BY_CONTEXT,
  KE_ITEM_CODE_SEARCH_FIELDS,
  KE_ITEM_TAX_RATES,
  KE_ITEM_TAX_RATE_VALUES,
  keItemCodeDisplayName,
  keItemCodeTaxRateDomain,
  keShowItemCodeField,
} from './lib/item-code';
export type {
  KeDomainTerm,
  KeItemCodeDomain,
  KeItemCodeFilter,
  KeItemTaxRate,
  KeItemTaxRateOption,
} from './lib/item-code';

export { keItemCodeAfterAmountChange, keShouldResetItemCode } from './lib/tax-onchange';
export { keOscuIsActive } from './lib/company';
export { keShowWhCertificateFields } from './lib/account-move';
export type { KeWhCertificateContext } from './lib/account-move';

export { KE_REPORT_COUNTS, KE_REPORT_PROVENANCE, KE_VAT_REPORT, KE_WH_REPORT } from './lib/report';
export type {
  KeReportColumn,
  KeReportCounts,
  KeReportExpression,
  KeReportLine,
  KeReportProvenance,
  KeTaxReport,
} from './lib/report';
