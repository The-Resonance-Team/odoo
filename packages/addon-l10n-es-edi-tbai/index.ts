// Public entry point: pure ports of Odoo 20 l10n_es_edi_tbai behavior -- the
// tax-agency URL tables, Spanish tax-id and recipient identification, invoice
// sequence/number extraction, the CRC-8 and TicketBAI ID/QR URL, software
// licence values, VAT regime codes, document/move state and send decisions,
// pre-send validators and their domains, the DesgloseIVA breakdown and totals,
// per-line amounts, agency response processing, Bizkaia LROE values and the
// vendor-bill IVA grouping. Implementation lives in lib/ and is private
// (packages/README.md). The QWeb XML rendering and signature, the SOAP/HTTP
// transport, ORM fields and writes, views, reports and data loading are not
// ported; docs/diff/l10n-es-edi-tbai.md maps every method to ported, gap or
// out of scope.

export { TBAI_EXTRA_CODES_SALE, TBAI_VERSION, getHeaderValues } from './lib/const';

export type { TbaiAgency, TbaiAgencyUrls, TbaiStringAgencyKey } from './lib/agencies';
export { URLS_ARABA, URLS_BIZKAIA, URLS_GIPUZKOA, getKey } from './lib/agencies';

export {
  hasVat,
  l10nEsAdditionalIdentifierType,
  l10nEsFreelancer,
  l10nEsHasIdentification,
  l10nEsIsForeign,
  splitVat,
} from './lib/vat';

export type { TbaiPartner, TbaiRecipient } from './lib/recipient';
export { getRecipientValues, l10nEsTbaiPartnerHasNif } from './lib/recipient';

export { getCrc8, getTbaiId, getTbaiQr } from './lib/qr';

export { purchaseSequenceAndNumber, tbaiSeqFromName, tbaiSequenceAndNumber } from './lib/sequence';

export type { TbaiLicense } from './lib/license';
export { getL10nEsTbaiLicenseDict, l10nEsTbaiLicenseDict } from './lib/license';

export type { TbaiDocumentState, TbaiMoveState } from './lib/state';
export {
  checkCanResetToDraft,
  checkCanSend,
  checkCanUnlink,
  computeTbaiIsEnabled,
  computeTbaiIsRequired,
  computeTbaiState,
  documentStateAfterResponse,
  ediDocumentName,
  getAttachmentName,
  isInChain,
  isTbaiApplicable,
  isTbaiLineIgnored,
  showResetToDraft,
} from './lib/state';

export type {
  CheckCanPostInput,
  ChainedDocumentDomain,
  EarlierChainedDocumentDomain,
  TbaiChainHead,
  TbaiCompanyConfig,
} from './lib/checks';
export {
  checkCanPost,
  earlierChainedDocumentDomain,
  lastChainedDocumentDomain,
} from './lib/checks';

export {
  TBAI_REGIME_CODE_LABELS,
  invoiceRegimeCode,
  nosujetoCausa,
  regimeAvailableCodes,
  regimeCodeAeat,
  regimeCodeValue,
  regimeKeyOverride,
  specialVatRegimeCodes,
  tbaiRegimeCodeLabels,
} from './lib/regime';

export type {
  TbaiDesgloseBlock,
  TbaiDesgloseResult,
  TbaiExentaDetail,
  TbaiInvoiceInfo,
  TbaiIvaDetail,
  TbaiNoSujeta,
  TbaiSujeta,
  TbaiTaxDetailsInfo,
  TbaiTaxDetailsValue,
  TbaiTaxForGrouping,
  TbaiTaxGroupingKey,
} from './lib/tax-details';
export { buildImporteDesglose, buildTaxDetailsInfo, tbaiTaxGroupingKey } from './lib/tax-details';

export type { TbaiBaseLineAmounts, TbaiTaxesData } from './lib/base-lines';
export { addBaseLinesTaxAmounts } from './lib/base-lines';

export { formatTbaiDate, formatTbaiFloat, formatTbaiTime, madridParts } from './lib/datetime';

export type { TbaiCreditNoteValues } from './lib/move-values';
export {
  deliveryDateValue,
  getCreditNoteValues,
  getRefundedValues,
  invoiceOrigin,
  invoiceRate,
  isSimplifiedInvoiceType,
} from './lib/move-values';

export type { TbaiArGiResponse, TbaiArGiValidation, TbaiBiResponse } from './lib/responses';
export {
  bizkaiaResponseHeaderErrors,
  processPostResponseArGi,
  processPostResponseBi,
} from './lib/responses';

export type { TbaiLroeDataHeader, TbaiLroeXmlValues, TbaiPurchaseValues } from './lib/lroe';
export {
  lroeDataHeader,
  lroeOperation,
  lroePostUrl,
  lroeXmlValues,
  purchaseDocumentValues,
} from './lib/lroe';

export type { TbaiVendorIvaValue, TbaiVendorLine, TbaiVendorTax } from './lib/vendor-bill';
export { getVendorBillTaxValues } from './lib/vendor-bill';
