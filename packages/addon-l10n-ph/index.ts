/**
 * Public Philippines localization entry point.
 * Implementation is private under lib/ (packages/README.md).
 */
export { PH_ACCOUNTS, PH_FISCAL_POSITIONS, PH_TAXES, PH_TAX_GROUPS } from './lib/bundle';
export type {
  PhAccountBundleRow,
  PhFiscalPositionBundleRow,
  PhRepartitionBundleRow,
  PhTaxBundleRow,
  PhTaxGroupBundleRow,
  PhText,
} from './lib/bundle';

export {
  PH_COUNTRY_CODE,
  PH_COMMERCIAL_FIELDS,
  isPhFiscalCountry,
  phEntityIsCompany,
} from './lib/ph-country';
export type { PhEntityType } from './lib/ph-country';
export { PH_DOCUMENT_LAYOUT_COMPANY_FIELDS, companyBranchCode } from './lib/ph-company';

export {
  PH_NAME_PREFIXES,
  PH_NAME_SUFFIXES,
  PH_NAME_TITLES,
  PH_PROFESSIONAL_SUFFIXES,
  phPartnerNameFields,
  splitPhName,
} from './lib/partner-name';
export type { PhNameSplit, PhPartnerNameFields, PhPartnerNameInput } from './lib/partner-name';

export { PH_VAT_PATTERN, checkPhVat, phVatBranchCode } from './lib/ph-vat';

export {
  PH_CAS_INVOICE_REPORT,
  PH_CAS_TAX_GROUP_XMLIDS,
  phCasInvoiceValues,
  phCasTaxGroupIds,
  phInvoiceReportName,
} from './lib/cas-invoice';
export type {
  PhCasCategory,
  PhCasInvoiceInput,
  PhCasInvoiceValues,
  PhCasTaxGroupKey,
  PhInvoiceReportInput,
  PhTaxGroupTotals,
  PhTaxSubtotal,
  PhTaxTotals,
} from './lib/cas-invoice';

export {
  aggregateBillLinesWithTotals,
  paymentJournalEntriesWithTotals,
} from './lib/payment-aggregation';
export type {
  PhAggregatedBillLine,
  PhPaymentLine,
  PhPaymentMove,
  PhPaymentTotals,
} from './lib/payment-aggregation';

export { phChartTemplateDefaults } from './lib/template-defaults';
export type {
  PhChartTemplateDefaults,
  PhTemplateDefaultValue,
  PhTemplateFieldValues,
  PhTemplateRefModel,
} from './lib/template-defaults';

export { PH_TAX_REPORTS, phTaxReport } from './lib/report';
export type {
  PhReportColumn,
  PhReportExpression,
  PhReportFoldability,
  PhReportLine,
  PhReportReferences,
  PhTaxReport,
} from './lib/report';

export { PhLocalizationError } from './lib/errors';
export type { PhLocalizationErrorCode } from './lib/errors';
