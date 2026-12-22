/**
 * Public Spain POS + TicketBAI localization entry point.
 * Implementation is private under lib/ (packages/README.md).
 *
 * Pure port of the Odoo 20 `l10n_es_edi_tbai_pos` addon: refund reasons and
 * their POS config payload, POS data fields and EDI mode, order TicketBAI
 * state and posting decisions, order validations, document/attachment/
 * credit-note values, VAT regime code, the EDI values payload with its sign
 * handling, receipt QR data and the web-client decisions. The ORM, RPC, web
 * service, QR rendering and UI are not ported; docs/diff/l10n-es-edi-tbai-pos.md
 * maps every method to ported, gap or out of scope.
 */
export {
  L10N_ES_REFUND_REASONS,
  posConfigLoadDataWithRefundReasons,
  refundReasonSelection,
  tbaiPosRefundReasons,
} from './lib/refund-reasons';
export type { RefundReason } from './lib/refund-reasons';

export { posDataFields, posEdiMode } from './lib/company';

export {
  chainHeadOrderDomain,
  chainRetryPlan,
  computeTbaiPosState,
  postDocumentPlan,
  postResultError,
  retryPostError,
  tbaiQrUrl,
} from './lib/order-state';
export type {
  ChainRetryPlan,
  OdooDomain,
  TbaiDocumentState,
  TbaiPosState,
  TbaiPostDocumentPlan,
  TbaiQrDocument,
} from './lib/order-state';

export { prepareInvoiceVals, savedOrderError } from './lib/order-validation';
export type { PosInvoiceOrder, PosInvoiceValsPlan, RefundedPosOrder } from './lib/order-validation';

export {
  attachmentValues,
  createEdiDocumentValues,
  creditNoteValues,
  documentName,
} from './lib/order-values';
export type {
  TbaiCreditNoteValues,
  TbaiPosAttachmentValues,
  TbaiPosEdiDocumentValues,
  TbaiRefundedOrder,
} from './lib/order-values';

export {
  SPECIAL_VAT_REGIME_CODES,
  posRegimeCode,
  regimeCodeAeat,
  specialVatRegimeCodes,
} from './lib/regime';

export { baseLineNames, signBaseLineAmounts, tbaiPosValues } from './lib/edi-values';
export type {
  TbaiPosBaseLineAmounts,
  TbaiPosNamedBaseLine,
  TbaiPosValues,
  TbaiPosValuesInput,
} from './lib/edi-values';

export { receiptDataWithTbaiQr } from './lib/receipt';
export type { PosReceiptImageData } from './lib/receipt';

export {
  fetchQrAfterValidation,
  printQrFetchNeeded,
  printerDataWithTbaiQr,
  refundReasonPopupDefault,
  refundReasonPopupPayload,
  refundReasonWrite,
  validationQrSrc,
  waitForPushOrder,
} from './lib/frontend';
export type { TbaiRefundReasonPayload, TbaiRefundReasonWrite } from './lib/frontend';
