/**
 * Public Hungarian localization entry point for the pure parts of
 * `l10n_hu_edi`. Implementation is private under lib/ (packages/README.md).
 */
export type { CurrencyLike } from './lib/format';
export {
  currencyRound,
  currencyRounding,
  formatBool,
  formatTimestamp,
  groupByConsecutive,
  pythonFloatStr,
} from './lib/format';

export type { HuCompanyPartner, PartnerVatData, TaxNumberParts, VatPartner } from './lib/vat';
export {
  HU_BANK_ACCOUNT_RE,
  HU_COMPANY_TIN_RE,
  HU_VAT_RE,
  formatBankAccountNumber,
  huCompanyFromVat,
  huViesVatNumber,
  normalizeAccountNumber,
  parseTaxNumber,
  partnerVatData,
  vatNumberParts,
} from './lib/vat';

export type { HuReportTotalsInput, HuTaxTotals, HuTaxTotalsSubtotal } from './lib/report-totals';
export { huReportTaxTotals } from './lib/report-totals';

export type {
  HuInvoiceLineValues,
  HuInvoiceValues,
  HuTaxSummaryValues,
  HuXmlAdvancePayment,
  HuXmlBank,
  HuXmlCompany,
  HuXmlCurrency,
  HuXmlInvoice,
  HuXmlLine,
  HuXmlParty,
  HuXmlTax,
  HuXmlTaxLine,
} from './lib/invoice-xml-types';
export { generateHuInvoiceXml } from './lib/invoice-xml';
export { invoiceDataElement, renderHuInvoiceXml } from './lib/invoice-xml-render';
export { buildHuInvoiceValues, isInboundMoveType } from './lib/invoice-xml-values';

export type {
  HuChainIndexInput,
  HuChainIndexMove,
  HuCurrencyRateDateInput,
  HuEdiAction,
  HuExchangeRateInput,
  HuMoveRef,
  HuNeedCancelInput,
  HuOperationTypeInput,
  HuPostedCheckInput,
  HuValidActionsInput,
} from './lib/actions';
export {
  checkPostedIfActive,
  huChainBaseIds,
  huChainIndex,
  huChainInvoiceIds,
  huCurrencyRateDate,
  huEdiAttachmentFilename,
  huEdiOperationType,
  huExchangeRate,
  huNeedCancelRequest,
  huShowResetToDraft,
  validHuEdiActions,
} from './lib/actions';

export type {
  HuCheckAdvanceInvoice,
  HuCheckBankAccount,
  HuCheckChainInvoice,
  HuCheckCompany,
  HuCheckError,
  HuCheckErrors,
  HuCheckInvoice,
  HuCheckKey,
  HuCheckLine,
  HuCheckPartner,
  HuCheckRecords,
  HuCheckRecordModel,
  HuCheckTax,
} from './lib/checks-types';
export { checkHuInvoices } from './lib/checks';

export type {
  HuAnnulmentStatus,
  HuEdiMessages,
  HuProcessingMessage,
  HuProcessingResult,
  HuTransactionOutcome,
  HuTransactionResultInput,
} from './lib/status';
export {
  errorsFromProcessingResult,
  processTransactionResult,
  queryStatusFailureMessages,
  tokenExchangeFailureMessages,
  uploadFailureOutcome,
  uploadSuccessOutcome,
} from './lib/status';

export { decryptAes128 } from './lib/nav-crypto';
export {
  calculateInvoiceHash,
  calculatePasswordHash,
  calculateRequestSignature,
  navSoftwareId,
} from './lib/nav-hash';

export type {
  OdooDomain,
  TaxAuditFilenameInput,
  TaxAuditSelection,
  DigestMoveDomainInput,
} from './lib/tax-audit';
export {
  HU_PURCHASE_MOVE_TYPES,
  digestMoveDomain,
  receiveBillsIntervalError,
  receiveBillsNotification,
  taxAuditBaseDomain,
  taxAuditExportDomain,
  taxAuditExportFilename,
} from './lib/tax-audit';

export type { HuAnnulmentCode, HuNavPaymentMode, HuNavProductCodeType } from './lib/codes';
export { HU_ANNULMENT_CODES, HU_NAV_PAYMENT_MODES, HU_NAV_PRODUCT_CODE_TYPES } from './lib/codes';

export type { HuNavTaxType } from './lib/tax-types';
export {
  DEFAULT_HU_TAX_REASONS,
  HU_MARGIN_SCHEME_TYPES,
  HU_NAV_TAX_TYPES,
  HU_VAT_EXEMPTION_TYPES,
  HU_VAT_OUT_OF_SCOPE_TYPES,
  huTaxReason,
} from './lib/tax-types';

export type { HuNavUomCode } from './lib/uom';
export { HU_NAV_UOM_CODES } from './lib/uom';
