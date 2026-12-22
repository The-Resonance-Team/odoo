/**
 * Public Spain Veri*Factu POS localization entry point: POS document state / warning / QR,
 * record values, refund reasons, invoicing plans, POS data loading and receipt data.
 * Implementation is private under lib/ (packages/README.md).
 */
export type {
  PosInvoiceType,
  PosOrderState,
  RecordIdentifier,
  RefundReason,
  TaxLike,
  VerifactuDocumentLike,
  VerifactuDocumentState,
  VerifactuDocumentType,
  VerifactuMoveType,
  VerifactuPosState,
  WarningLevel,
} from './lib/types';

export { qrCodeImgUrl, quotePlus, urlEncode } from './lib/qr';

export type { PosOrderWarning } from './lib/documents';
export {
  documentsState,
  isWaitingDocument,
  lastDocument,
  posOrderQrCode,
  posOrderWarning,
  waitingDocuments,
} from './lib/documents';

export {
  MAIN_TAX_TYPES,
  flattenTaxesHierarchy,
  posTaxApplicability,
  taxApplicability,
} from './lib/tax';

export type {
  PosRecordDocumentValues,
  PosRecordRefundedOrder,
  PosRecordValues,
  PosRecordValuesInput,
} from './lib/record';
export {
  posOrderCheck,
  posOrderInvoiceName,
  posRecordValues,
  simplifiedInvoiceName,
} from './lib/record';

export type {
  InvoiceGenerationPlan,
  PrepareInvoiceValsResult,
  SavedOrderCheckInput,
} from './lib/invoicing';
export {
  invoiceGenerationPlan,
  invoiceVerifactuValues,
  marksAfterPayment,
  prepareInvoiceVals,
  savedOrderError,
  sequenceNumberAllowed,
} from './lib/invoicing';

export { posConfigData, posDataFields, posEdiMode, waitForPushOrder } from './lib/pos-data';

export type { RefundInfoDecision, RefundReasonOption } from './lib/refund';
export {
  REFUND_REASONS,
  popupDefaultRefundReason,
  refundInfoDecision,
  refundReasonFromPopupPayload,
  refundReasonTypes,
} from './lib/refund';

export type { PosReceiptData } from './lib/receipt';
export { posReceiptData, printerQrValue, receiptInvoiceLabel } from './lib/receipt';
