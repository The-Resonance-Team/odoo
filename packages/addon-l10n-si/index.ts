/**
 * Public Slovenia localization entry point: the pure behavior of Odoo 20's
 * l10n_si addon (payment references, taxable-supply-date decisions, chart
 * defaults, address format, chart data and tax report structures).
 * Implementation is private under lib/ (packages/README.md);
 * docs/diff/l10n-si.md maps every method to ported, gap or out of scope.
 */

export {
  buildSiReference,
  siInvoiceReference,
  siPartnerReference,
  siReferenceCheckDigit,
  SI_INVOICE_REFERENCE_LABEL,
  SI_INVOICE_REFERENCE_MODEL,
} from './lib/reference';
export type {
  SiInvoiceReferenceInput,
  SiPartnerReferenceInput,
  SiRecordId,
  SiReferenceInput,
} from './lib/reference';

export { defaultInvoiceReferenceModel, SI_INVOICE_REFERENCE_FALLBACK } from './lib/journal';

export {
  accountingDateSource,
  defaultCurrencyRateDate,
  invoiceCurrencyRateDate,
  showTaxableSupplyDate,
  taxableSupplyDatePlaceholder,
  SI_COUNTRY_CODE,
  SI_TAXABLE_SUPPLY_DATE_PLACEHOLDER,
} from './lib/move-dates';
export type {
  SiAccountingDateSourceInput,
  SiCurrencyRateDateInput,
  SiDefaultCurrencyRateDateInput,
  SiTaxableSupplyVisibilityInput,
} from './lib/move-dates';

export { formatSiAddress, SI_ADDRESS_FORMAT } from './lib/address';
export type { SiAddressInput } from './lib/address';

export { siChartTemplateDefaults } from './lib/template-defaults';
export type {
  SiChartTemplateDefaults,
  SiTemplateDefaultValue,
  SiTemplateFieldValues,
  SiTemplateRefModel,
} from './lib/template-defaults';

export {
  SI_ACCOUNTS,
  SI_COUNTS,
  SI_FISCAL_POSITIONS,
  SI_PROVENANCE,
  SI_TAXES,
  SI_TAX_GROUPS,
  SI_TAX_TAG_NAMES,
} from './lib/bundle';
export type {
  SiAccountBundleRow,
  SiBundleCounts,
  SiFiscalPositionAccountPair,
  SiFiscalPositionBundleRow,
  SiRepartitionBundleRow,
  SiTaxBundleRow,
  SiTaxGroupBundleRow,
  SiTranslatedText,
} from './lib/bundle';

export { siTaxReport, SI_REPORT_COUNTS, SI_REPORT_PROVENANCE, SI_TAX_REPORTS } from './lib/report';
export type {
  SiReportColumn,
  SiReportCounts,
  SiReportExpression,
  SiReportFoldability,
  SiReportLine,
  SiReportReferences,
  SiTaxReport,
} from './lib/report';
