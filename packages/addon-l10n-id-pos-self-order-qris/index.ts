/**
 * Public entry point for Odoo 20's `l10n_id_pos_self_order_qris` decisions:
 * kiosk QRIS payment-method predicates and domains, the QR create/poll/settle
 * plans, and the kiosk client's deadline, poll, countdown and failure decisions.
 * Implementation is private under lib/ (packages/README.md).
 */

export {
  KIOSK_QRIS_REUSE_WINDOW_SECONDS,
  KIOSK_QRIS_TIMEOUT_SECONDS,
  KIOSK_QR_ACTIONS,
  KIOSK_QR_TRANSACTION_ORDER,
  QRIS_FALLBACK_TIMEOUT_MS,
  QRIS_POLL_INTERVAL_MS,
  QRIS_QR_SIZE,
} from './lib/constants';
export type { KioskQrAction } from './lib/constants';

export type { PosDomain, PosDomainGroup, PosDomainLeaf, PosDomainValue } from './lib/domain';

export {
  allowedSelfOrderActions,
  isKioskQris,
  posDataFields,
  selfOrderPaymentDomain,
} from './lib/payment-method';
export type { KioskPaymentMethod, SelfOrderPaymentDomainInput } from './lib/payment-method';

export {
  KIOSK_QR_NO_OPEN_ORDER_MESSAGE,
  kioskQrExpiresIn,
  kioskQrFetchStatus,
  kioskQrOrderQuery,
  kioskQrTransactionQuery,
} from './lib/qr-transactions';
export type {
  KioskOrderQuery,
  KioskQrStatus,
  KioskQrStatusInput,
  KioskQrTransaction,
  KioskQrTransactionQuery,
} from './lib/qr-transactions';

export { kioskQrContext, kioskQrGenerate } from './lib/qr-generate';
export type {
  KioskQrBankSource,
  KioskQrContext,
  KioskQrGenerateInput,
  KioskQrGenerateOutcome,
} from './lib/qr-generate';

export {
  KIOSK_QRIS_INVALID_METHOD_MESSAGE,
  kioskQrCreatePayment,
  kioskQrPollPayment,
} from './lib/kiosk-actions';
export type {
  KioskOrder,
  KioskQrCreateDeps,
  KioskQrCreateOutcome,
  KioskQrPollDeps,
  KioskQrPollOutcome,
} from './lib/kiosk-actions';

export { kioskQrSettlementPlan } from './lib/settlement';
export type {
  KioskQrPaymentValues,
  KioskQrSettlementOrder,
  KioskQrSettlementPlan,
} from './lib/settlement';

export {
  KIOSK_PAYMENT_ACTION_PATH_PREFIX,
  QRIS_EXPIRED_MESSAGE,
  QRIS_TIMEOUT_MESSAGE,
  qrisCreateOutcome,
  qrisDeadline,
  qrisPollAfterCall,
  qrisPollAfterError,
  qrisPollBeforeCall,
  qrisRpcRequest,
} from './lib/payment-qris';
export type {
  QrisCreateOutcome,
  QrisCreateResponse,
  QrisPollAction,
  QrisPollAfterInput,
  QrisPollBeforeInput,
  QrisRpcRequest,
} from './lib/payment-qris';

export {
  QRIS_RETRY_HINT,
  formatQrCountdown,
  qrCountdownDisplay,
  qrPaymentFailedPlan,
  qrTimerTick,
  showQrCode,
} from './lib/payment-page';
export type { QrCountdownDisplay, QrPaymentFailedPlan, QrTimerTick } from './lib/payment-page';
