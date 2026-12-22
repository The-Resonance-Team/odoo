/**
 * Public Singapore localization entry point: chart/tax bundle, chart-template
 * defaults, GST tax report structure and the pure model helpers.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  SG_ACCOUNTS,
  SG_ACCOUNT_TAGS,
  SG_ACCOUNT_TAG_XMLIDS,
  SG_COUNTS,
  SG_DEPRECIATION_MODELS,
  SG_FISCAL_POSITIONS,
  SG_TAG_NAMES,
  SG_TAXES,
  SG_TAX_GROUPS,
} from './lib/bundle';
export type {
  SgAccountBundleRow,
  SgAccountTagBundleRow,
  SgDepreciationModelBundleRow,
  SgFiscalPositionBundleRow,
  SgRepartitionBundleRow,
  SgTaxBundleRow,
  SgTaxGroupBundleRow,
  SgTranslatedText,
} from './lib/bundle';

export { SgError } from './lib/errors';
export type { SgErrorCode } from './lib/errors';

export {
  SG_ACCOUNT_PARENT_XMLIDS,
  sgAccountParentXmlid,
  sgChartTemplateDefaults,
} from './lib/template-defaults';
export type {
  SgChartTemplateDefaults,
  SgTemplateDefaultValue,
  SgTemplateFieldValues,
  SgTemplateRefModel,
} from './lib/template-defaults';

export { SG_TAX_REPORT } from './lib/report';
export type {
  SgReportColumn,
  SgReportExpression,
  SgReportFoldability,
  SgReportLine,
  SgReportReferences,
  SgTaxReport,
} from './lib/report';

export {
  calcSgBusinessCheckDigit,
  calcSgLocalCompanyCheckDigit,
  calcSgOtherCheckDigit,
  compactSgUen,
  isSgUenValid,
  validateSgUen,
  validateSgUenIdentifier,
} from './lib/uen';
export type { SgUenOptions } from './lib/uen';

export {
  SG_UEN_IDENTIFIER,
  companyUen,
  deduceCountryCodeWithUen,
  documentLayoutUen,
  normalizeSgIdentifier,
  partnerUen,
  setPartnerUen,
} from './lib/partner';

export {
  PAYNOW_PROXY_TYPE_CODES,
  SG_PROXY_TYPE_SELECTION,
  buildPayNowQrPayload,
  checkPayNowProxy,
  checkPayNowQrCode,
  isPayNowProxyType,
  payNowAdditionalDataField,
  payNowCountryProxyKeys,
  payNowDisplayQrSetting,
  payNowErrorMessage,
  payNowMerchantAccountInfo,
  payNowQrCodeName,
} from './lib/paynow';

export { customerAccountingGstAmount, isCustomerAccountingLine } from './lib/customer-accounting';
export type { SgCustomerAccountingInput, SgInvoiceLineCategory } from './lib/customer-accounting';

export { SG_UBL_TAX_CATEGORY_CODES, sgUblTaxCategoryLabel } from './lib/tax-categories';
export type { SgUblTaxCategoryCode } from './lib/tax-categories';

export {
  SG_INVOICE_REPORT,
  SG_PEPPOL_DOCUMENT_TYPES,
  sgInvoiceReportName,
  sgPeppolDocumentTypes,
} from './lib/export';

export {
  SG_PEPPOL_RECEIVER_DOMAIN,
  SG_PEPPOL_ROUTING_SCHEME,
  isSgPeppolReceiver,
  sgParticipantStatusPlan,
} from './lib/peppol';
export type { SgParticipantStatusPlan, SgPeppolCompanyState } from './lib/peppol';
