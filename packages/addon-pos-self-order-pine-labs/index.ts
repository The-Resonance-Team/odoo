/**
 * Public entry point for Odoo 20's `pos_self_order_pine_labs` decisions:
 * Pine Labs kiosk payment request shaping, deterministic transaction/signature
 * binding, signature verification, approved-payment mapping, duplicate guards,
 * and kiosk route/timeout constants. HTTP/ORM/UI wiring stays in Odoo; this
 * module ports the pure decisions those layers rely on.
 */

export {
  PINE_LABS_HMAC_SCOPE,
  PINE_LABS_INACTIVITY_TIMEOUT_MS,
  PINE_LABS_KIOSK_ROUTES,
  PINE_LABS_PAISA_FACTOR,
  PINE_LABS_POLL_INTERVAL_MS,
  PINE_LABS_PROVIDER,
  PINE_LABS_TXN_APPROVED,
} from './lib/constants';
export type { PineLabsKioskRoute } from './lib/constants';

export {
  buildKioskPaymentRequest,
  buildPineLabsHmacMessage,
  buildPineLabsSignaturePayload,
  buildPineLabsTransactionNumber,
  constantTimeEqual,
  enrichKioskPaymentResponse,
  isPineLabsSignatureValid,
  signPineLabsHmacSha256,
  toPaisa,
} from './lib/payment-method';
export type {
  PineLabsEnrichedPaymentResponse,
  PineLabsKioskPaymentRequest,
  PineLabsPaymentResponse,
  PineLabsSignatureCheckInput,
  PineLabsTransactionNumberInput,
} from './lib/payment-method';

export {
  buildApprovedPineLabsPaymentValues,
  buildPineLabsCancelRequest,
  isDuplicatePineLabsPayment,
  isPineLabsKioskRequestAllowed,
  isPineLabsTxnApproved,
} from './lib/controller';
export type {
  PineLabsApprovedPaymentValues,
  PineLabsCancelRequest,
  PineLabsFetchAccessInput,
  PineLabsRecordedPayment,
  PineLabsStatusResponse,
} from './lib/controller';
