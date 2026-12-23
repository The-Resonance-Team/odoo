/**
 * Public Egypt E-Receipts Point of Sale entry point: the pure POS decisions of
 * Odoo 20's `l10n_eg_edi_pos`. Implementation is private under lib/
 * (packages/README.md).
 *
 * The package maps plain values (ids, amounts, tax descriptors, partner and
 * branch data) and returns the payload value, the error list or the write plan
 * a patched method would apply. ORM fields, HTTP calls, attachments, views,
 * assets and translations are not ported; docs/diff/l10n-eg-edi-pos.md maps
 * every Odoo method to Ported, Gap or Out of scope.
 */

export { EDI_DEFAULT_PRECISION_DIGITS, ediRound } from './lib/rounding';

export { POS_ETA_STATES, etaStatusLabel, planPosOrderPaid, stateForPreprod } from './lib/state';
export type { PosEtaState, PosOrderPaidInput, PosOrderPaidPlan } from './lib/state';

export { ETA_DEFAULT_PAYMENT_CODE, ETA_PAYMENT_CODES, etaPaymentMethodCode } from './lib/payment';
export type { EtaPaymentCode } from './lib/payment';

export {
  buildEtaAuthRequest,
  checkEtaCredentials,
  isEtaTokenUsable,
  planEtaAuthResponse,
  posConfigReadExtras,
} from './lib/config';
export type {
  EtaAuthPlan,
  EtaAuthRequest,
  EtaAuthRequestBody,
  EtaAuthRequestHeader,
  EtaPosCredentials,
  EtaTokenCacheEntry,
  EtaTokenCacheInput,
  PosConfigReadExtrasInput,
} from './lib/config';

export { buildEtaReceiptHeader, formatEtaDateTime } from './lib/header';
export type { EtaReceiptHeader, EtaReceiptHeaderInput } from './lib/header';

export { buildEtaBuyer, etaBuyerType } from './lib/buyer';
export type { EtaBuyer, EtaBuyerInput } from './lib/buyer';

export { buildEtaItemData } from './lib/items';
export type {
  EtaCommercialDiscount,
  EtaGlobalDiscount,
  EtaItemData,
  EtaItemDataResult,
  EtaItemTotals,
  EtaLineTax,
  EtaPosLine,
  EtaTaxableItem,
  EtaTaxTotal,
} from './lib/items';

export { buildEtaReceipt, buildEtaSeller, etaReceiptSignatures } from './lib/receipt';
export type {
  EtaReceipt,
  EtaReceiptInput,
  EtaSeller,
  EtaSellerAddress,
  EtaSellerInput,
} from './lib/receipt';

export { ETA_INVOICE_DOMAINS, etaReceiptQrUrl, receiptQrValue } from './lib/qr';
export type { EtaReceiptQrInput, ReceiptQrValueInput } from './lib/qr';

export { flattenEtaError, planEtaResponse, planEtaSendStart } from './lib/response';
export type {
  EtaResponseInput,
  EtaResponsePlan,
  EtaResponseWrites,
  EtaSendStartInput,
  EtaSendStartPlan,
  EtaSendStartWrites,
} from './lib/response';

export { ETA_RECEIPT_ERRORS, checkEtaReceiptData } from './lib/validation';
export type { EtaValidationInput, EtaValidationLine } from './lib/validation';

export {
  ETA_RECEIPT_SUBMITTED_MESSAGE,
  buildEtaEnvelope,
  buildEtaReceiptSubmission,
  etaJsonAttachmentName,
  etaJsonDownloadAction,
  etaResendNotification,
} from './lib/envelope';
export type {
  EtaEnvelope,
  EtaJsonDownloadAction,
  EtaJsonDownloadInput,
  EtaReceiptSubmission,
  EtaResendNotification,
} from './lib/envelope';

export {
  invoiceButtonBlocked,
  partnerSelectionBlocked,
  showEtaStatus,
  thresholdPartnerBlocked,
} from './lib/frontend';
export type {
  InvoiceButtonGuardInput,
  PartnerSelectionGuardInput,
  ThresholdPartnerGuardInput,
} from './lib/frontend';
