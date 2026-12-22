/**
 * Public Slovak localization entry point: chart/tax bundle, report structure
 * and the pure model behavior. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  SK_ACCOUNTS,
  SK_COUNTS,
  SK_DEPRECIATION_MODELS,
  SK_FISCAL_POSITIONS,
  SK_PROVENANCE,
  SK_TAXES,
  SK_TAX_GROUPS,
} from './lib/bundle';
export type {
  SkAccountBundleRow,
  SkBundleCounts,
  SkBundleProvenance,
  SkDepreciationModelBundleRow,
  SkFiscalPositionBundleRow,
  SkRepartitionBundleRow,
  SkTaxBundleRow,
  SkTaxGroupBundleRow,
  SkTranslatedText,
} from './lib/bundle';

export { SK_REPORT_COUNTS, SK_TAX_REPORT, skReportAncestors, skReportLine } from './lib/report';
export type {
  SkReportColumn,
  SkReportCounts,
  SkReportExpression,
  SkReportFoldability,
  SkReportLine,
  SkReportReferences,
  SkTaxReport,
} from './lib/report';

export { skChartTemplateDefaults } from './lib/template-defaults';
export type {
  SkChartTemplateDefaults,
  SkTemplateDefaultValue,
  SkTemplateFieldValues,
  SkTemplateRefModel,
} from './lib/template-defaults';

export { SkError } from './lib/errors';
export type { SkErrorCode } from './lib/errors';

export {
  SK_PAY_BY_SQUARE_LZMA1_FILTER,
  SK_QR_MAX_BENEFICIARY_NAME,
  SK_QR_MAX_PAYMENT_NOTE,
  SK_QR_MAX_VARIABLE_SYMBOL,
  formatSkQrAmount,
  sanitizeAccountNumber,
  skAvailableQrMethod,
  skPayBySquareDueDate,
  skPayBySquareFrame,
  skPayBySquarePaymentData,
  skPayBySquareVariableSymbol,
  skQrDueDateContext,
  skQrErrorMessage,
  skQrGenerationError,
  skQrGenerationParams,
} from './lib/pay-by-square';
export type {
  SkLzma1Compressor,
  SkPayBySquareInput,
  SkQrCurrency,
  SkQrGenerationParams,
  SkQrPartnerBank,
} from './lib/pay-by-square';

export { base32hexDecode, base32hexEncode, concatBytes, crc32 } from './lib/encoding';

export { skShowTaxableSupplyDate, skTaxableSupplyDate } from './lib/taxable-supply';
export type { SkTaxableSupplyInput } from './lib/taxable-supply';

export {
  SK_ENTERPRISE_IDENTIFIER,
  SK_INCOME_TAX_IDENTIFIER,
  skCompanyIncomeTaxIdFromIdentifier,
  skIncomeTaxIdInverse,
  skInvoiceEnterpriseNumberVisible,
  skInvoiceTradeRegistryVisible,
  skLayoutEnterpriseNumberVisible,
  skLayoutHideVatRegistryInAddressList,
  skLayoutIncomeTaxIdVisible,
} from './lib/company-identifiers';
export type { SkIdentifierUpdate } from './lib/company-identifiers';
