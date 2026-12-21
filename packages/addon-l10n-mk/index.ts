/**
 * Public North Macedonia localization entry point: deployment bundle,
 * chart-template defaults, VAT-04 report structure and the account.move
 * taxable-supply-date decisions. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  MK_ACCOUNTS,
  MK_FISCAL_POSITIONS,
  MK_TAG_NAMES,
  MK_TAXES,
  MK_TAX_GROUPS,
} from './lib/bundle';
export type {
  MkAccountBundleRow,
  MkFiscalPositionAccountBundleRow,
  MkFiscalPositionBundleRow,
  MkRepartitionBundleRow,
  MkTaxBundleRow,
  MkTaxGroupBundleRow,
  MkTranslatedText,
} from './lib/bundle';
export { MK_CODE_DIGITS, mkAccountCode, mkChartTemplateDefaults } from './lib/template-defaults';
export type {
  MkChartTemplateDefaults,
  MkTemplateDefaultValue,
  MkTemplateFieldValues,
  MkTemplateRefModel,
} from './lib/template-defaults';
export { MkDataError } from './lib/errors';
export type { MkDataErrorCode } from './lib/errors';
export { MK_TAX_REPORT } from './lib/report';
export type {
  MkReportColumn,
  MkReportExpression,
  MkReportFoldability,
  MkReportLine,
  MkReportReferences,
  MkTaxReport,
} from './lib/report';
export {
  mkAccountingDateSource,
  mkDefaultCurrencyRateDate,
  mkInvoiceCurrencyRateDate,
  mkShowTaxableSupplyDate,
  mkTaxableSupplyDatePlaceholder,
} from './lib/taxable-supply-date';
export type {
  MkAccountingDateSourceInput,
  MkCurrencyRateDateInput,
  MkTaxableSupplyDisplayInput,
} from './lib/taxable-supply-date';
