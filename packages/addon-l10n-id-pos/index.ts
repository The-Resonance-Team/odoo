/**
 * Public Indonesia Point of Sale localization entry point: the pure QRIS
 * decisions of Odoo 20's `l10n_id_pos`. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  QRIS_MISSING_TRANSACTION_MESSAGE,
  isQrisVerificationNeeded,
  verifyQrisPaymentStatus,
} from './lib/qris-payment';
export type {
  QrisLatestTransaction,
  QrisPaymentMethodConfig,
  QrisVerificationOutcome,
} from './lib/qris-payment';
export {
  idPosQrisRecordDomain,
  idPosQrisSupportedModels,
  POS_ORDER_MODEL,
  POS_ORDER_QRIS_LINK_FIELD,
} from './lib/qris-transaction';
export type { IdPosDomainLeaf, PosOrderQrisLinkField } from './lib/qris-transaction';
export {
  posQrPopupProps,
  qrisConfirmOutcome,
  qrisConfirmRequest,
  QRIS_UNPAID_DIALOG,
  QRIS_VERIFICATION_ERROR_DIALOG,
  QRIS_VERIFICATION_FAILURE_DIALOG,
} from './lib/qr-popup';
export type {
  PosPaymentQrIds,
  QrProps,
  QrisConfirmOutcome,
  QrisConfirmRequest,
  QrisConfirmTarget,
  QrisDialogMessage,
  QrisVerificationResponse,
} from './lib/qr-popup';
export { posQrisContext } from './lib/qr-context';
export type { PosQrisContext } from './lib/qr-context';
