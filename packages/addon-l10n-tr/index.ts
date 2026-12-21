/**
 * Public Türkiye localization entry point: chart/tax bundle, KDV and stamp
 * tax report structures, chart-template defaults and the pure helper
 * decisions. Implementation is private under lib/ (packages/README.md).
 */
export {
  TR_ACCOUNTS,
  TR_FISCAL_POSITIONS,
  TR_PROVENANCE,
  TR_TAG_NAMES,
  TR_TAXES,
  TR_TAX_GROUPS,
  trBundleCounts,
  trTaxAccountClosure,
} from './lib/bundle';
export type {
  TrAccountBundleRow,
  TrBundleCounts,
  TrFiscalPositionBundleRow,
  TrRepartitionBundleRow,
  TrTaxBundleRow,
  TrTaxGroupBundleRow,
  TrTranslatedText,
} from './lib/bundle';

export {
  TR_KDV_REPORT,
  TR_REPORT_PROVENANCE,
  TR_STAMP_TAX_REPORT,
  TR_TAX_REPORTS,
  trReportExpressions,
} from './lib/report';
export type {
  TrReportColumn,
  TrReportExpression,
  TrReportFoldability,
  TrReportLine,
  TrReportReferences,
  TrTaxReport,
} from './lib/report';

export { trChartTemplateDefaults } from './lib/template-defaults';
export type {
  TrChartTemplateDefaults,
  TrTemplateDefaultValue,
  TrTemplateFieldValues,
  TrTemplateRefModel,
} from './lib/template-defaults';

export { TrError } from './lib/errors';
export type { TrErrorCode } from './lib/errors';

export {
  compactTrTaxNumber,
  isValidTckimlik,
  isValidTrTaxNumber,
  isValidVkn,
  trTaxNumberKind,
  vknCheckDigit,
} from './lib/tax-number';
export type { TrTaxNumberKind } from './lib/tax-number';

export {
  filterTrAdditionalIdentifiers,
  isTaxOfficeFieldVisible,
  taxOfficeMissingMessage,
  taxOfficeName,
  taxOfficeStateCode,
  withTrTaxOfficeDisplayName,
} from './lib/partner';
export type { TrAdditionalIdentifierMetadata, TrTaxOfficeDisplayOptions } from './lib/partner';

export { allowedCompanyCountryCodes, companyTaxOfficeId } from './lib/company';
export type { TrSessionCompany } from './lib/company';

export {
  copiedLineReturnAccount,
  journalReturnAccount,
  productSalesReturnAccount,
  refundLineAccountOverride,
} from './lib/sales-return';
export type {
  TrCopiedLineInput,
  TrJournalReturnAccountInput,
  TrProductCreateInput,
  TrRefundLineAccountInput,
} from './lib/sales-return';

export { trFiscalPositionTaxMap } from './lib/fiscal-position';
