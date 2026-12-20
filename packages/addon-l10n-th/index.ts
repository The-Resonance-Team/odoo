/**
 * Public Thailand localization entry point.
 * Implementation is private under lib/ (packages/README.md).
 *
 * Scope: the pure, DB-free behavior of Odoo 20's l10n_th addon. The chart
 * data is a typed bundle; chart loading, ORM models, views and reports stay
 * out of scope (docs/diff/l10n-th.md).
 */
export {
  TH_ACCOUNTS,
  TH_COUNTS,
  TH_FISCAL_POSITIONS,
  TH_PROVENANCE,
  TH_REPORT_COUNTS,
  TH_TAXES,
  TH_TAX_GROUPS,
  thAccountByXmlid,
  thFiscalPositionByXmlid,
  thTaxByXmlid,
  thTaxGroupByXmlid,
} from './lib/bundle';
export type {
  ThAccountBundleRow,
  ThBundleCounts,
  ThFiscalPositionBundleRow,
  ThRepartitionBundleRow,
  ThReportCounts,
  ThTaxBundleRow,
  ThTaxGroupBundleRow,
  ThTranslatedText,
} from './lib/bundle';
export {
  TH_CODE_DIGITS,
  TH_COMPANY_DEFAULTS,
  TH_SEQUENCES,
  resolveThCompanyDefaults,
  thMissingClosureAccounts,
  thTaxAccountClosure,
} from './lib/chart-template';
export type {
  ThCompanyDefault,
  ThDefaultRefs,
  ThDefaultValue,
  ThResolvedDefaults,
  ThSequenceDefault,
} from './lib/chart-template';
export {
  thAutoApplyFiscalPositions,
  thFiscalPositionTaxLinks,
  thTaxMapForFiscalPosition,
} from './lib/fiscal-position';
export type { ThFiscalPositionTaxLink } from './lib/fiscal-position';
export {
  TH_COMPANY_TYPES,
  TH_PARTNER_TITLES,
  computeIsCompanyTh,
  computeThAddressNoCountry,
  computeThBranchName,
  thVatRequiredValid,
} from './lib/partner';
export type { ThBranchInput, ThCommercialPartnerIdentity, ThPartnerIdentity } from './lib/partner';
export {
  TH_PROXY_TYPES,
  buildThEmvQrPayload,
  checkThProxy,
  checkThQrCode,
  countryProxyKeys,
  displayQrSetting,
  emvQrCodeName,
  thMerchantAccountInfo,
  thQrErrorMessage,
} from './lib/qr';
export type { ThBankAccount, ThProxyType, ThQrInput, ThQrPartnerBank } from './lib/qr';
export {
  TH_INCOME_TAX_TYPES,
  thIncomeTaxTypeAfterDependencyChange,
  thIncomeTaxTypeOthersAfterChange,
} from './lib/income-tax';
export type { ThIncomeTaxDependencies, ThIncomeTaxTypeChange } from './lib/income-tax';
export { TH_TAX_REPORT, thReportLineByCode } from './lib/tax-report';
export type {
  ThReportColumn,
  ThReportEngine,
  ThReportExpression,
  ThReportLine,
  ThTaxReport,
} from './lib/tax-report';
export {
  TH_INVOICE_REPORT_XMLID,
  TH_RECEIPT_TAX_INVOICE_SEQUENCE_CODE,
  TH_REPORT_TAX_INVOICE_XMLID,
  TH_TAX_INVOICE_SEQUENCE_CODE,
  flattenThTaxesHierarchy,
  getThMovesDomain,
  getThTaxInvoiceDocumentTitle,
  isThExigibleInvoiceLine,
  selectThTaxInvoiceSequence,
  thInvoiceReportName,
  thTaxInvoiceSequenceCode,
} from './lib/tax-invoice';
export type {
  ThDomainLeaf,
  ThHierarchyTax,
  ThInvoiceLineExigibilityInput,
  ThSequenceCandidate,
  ThSequenceSelection,
  ThTaxInvoiceTitleInput,
} from './lib/tax-invoice';
export {
  getThCashBasisTaxGroupAmounts,
  getThTaxInvoiceBaseLines,
  getThTaxInvoiceLineData,
  getThTaxInvoiceTotals,
} from './lib/tax-invoice-totals';
export type {
  ThCashBasisTaxAmounts,
  ThInvoiceTaxInput,
  ThTaxGroupAmount,
  ThTaxInvoiceBaseLine,
  ThTaxInvoiceLine,
  ThTaxInvoiceLineData,
  ThTaxInvoiceSourceLine,
  ThTaxInvoiceTotals,
  ThTaxLineAmountInput,
  ThUomConversion,
} from './lib/tax-invoice-totals';
export { getThCreditDebitNoteAmounts } from './lib/credit-debit-note';
export type {
  ThCreditDebitNoteAmount,
  ThCreditDebitNoteInput,
  ThMoveAmount,
} from './lib/credit-debit-note';
export {
  TH_REPORT_50_TAWI_XMLID,
  TH_TAWI_NO_ELIGIBLE_MESSAGE,
  TH_WTH_CONDITIONS,
  computeThWthCondition,
  filterThTawiPayments,
  isThTawiEligible,
  thTawiInvalidMessage,
  thTawiReportFilename,
  thWthConditionForPaymentVals,
} from './lib/wth';
export type {
  ThTawiFilter,
  ThTawiPaymentInput,
  ThWthCondition,
  ThWthConditionInput,
  ThWthPaymentValsInput,
} from './lib/wth';
