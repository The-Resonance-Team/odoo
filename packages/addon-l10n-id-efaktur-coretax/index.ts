/**
 * Public Indonesia e-Faktur (Coretax) localization entry point: the pure
 * decisions and payload builders of Odoo 20's l10n_id_efaktur_coretax.
 * Implementation is private under lib/ (packages/README.md);
 * docs/diff/l10n-id-efaktur-coretax.md maps every Odoo method to its status.
 */

export { COUNTRY_CODE_MAP, buyerCountryCode } from './lib/country-codes';

export {
  ADD_INFO_07,
  ADD_INFO_08,
  BUYER_DOCUMENT_TYPES,
  FACILITY_INFO_07,
  FACILITY_INFO_08,
  TAX_TRANSACTION_CODE,
  addInfoFromFacilityInfo,
  facilityInfoFromAddInfo,
} from './lib/selections';
export type { SelectionEntry } from './lib/selections';

export {
  DEFAULT_PRODUCT_CODE,
  DEFAULT_UOM_CODE,
  UOM_CODE_BY_UOM_XMLID,
  UOM_CODES,
  defaultProductCode,
  defaultProductCodeXmlid,
  efakturUomCode,
  productCodeDisplayName,
  productCodeSearchDomain,
  uomCodeDisplayName,
} from './lib/efaktur-codes';

export {
  DEFAULT_BUYER_DOCUMENT_TYPE,
  DEFAULT_TRANSACTION_CODE,
  buyerDocumentToXml,
  computePartnerIsCompany,
  tkuBranch,
} from './lib/partner';
export type { PartnerCompanyInput } from './lib/partner';

export {
  LINE_PPN_TAX_GROUP_IDS,
  PPN_TAX_GROUP_IDS,
  TAX_GROUP,
  ZERO_TAX_GROUP_IDS,
  validateTaxGroups,
} from './lib/tax-groups';
export type { EfakturTax, EfakturTaxGroupInvoice, EfakturTaxGroupLine } from './lib/tax-groups';

export {
  IDR_ROUNDING,
  buildInvoiceLineVals,
  buildInvoiceVals,
  computeKodeTransaksi,
  isEfakturAvailable,
  prepareEfakturVals,
} from './lib/invoice';
export type {
  EfakturAvailabilityInput,
  EfakturGoodServiceVals,
  EfakturInvoiceHeaderInput,
  EfakturInvoiceHeaderVals,
  EfakturInvoiceVals,
  EfakturLineInput,
  EfakturPreparedMove,
} from './lib/invoice';

export {
  isNegativeLine,
  markNegativeLinesAsGlobalDiscount,
  remainingNegativeBaseLines,
} from './lib/negative-lines';
export type { EfakturDiscountBaseLine } from './lib/negative-lines';

export {
  DOCUMENT_MODEL,
  DOCUMENT_MISMATCH_MESSAGE,
  zipFileName,
  attachmentFileName,
  checkDownloadCompanies,
  collectDownloadErrors,
  documentGenerationError,
  documentLinkDecision,
  documentMismatchAction,
  documentName,
  downloadAttachmentsAction,
  downloadAttachmentsUrl,
  downloadResponseKind,
  formatDownloadValidationError,
  generationMessage,
} from './lib/download';
export type {
  EfakturDocumentGenerationError,
  EfakturDocumentInvoice,
  EfakturDocumentLinkDecision,
  EfakturDocumentLinkInput,
  EfakturRedirectAction,
  EfakturDownloadInput,
  EfakturDownloadInvoice,
  EfakturDownloadPartner,
} from './lib/download';

export { buildEfakturXml } from './lib/xml';
