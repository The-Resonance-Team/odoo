/**
 * The kiosk QR create/poll entry points
 * (odoo-old/addons/l10n_id_pos_self_order_qris/models/pos_payment_method.py:143-199).
 *
 * The method guard, order lookup, status decision and settle decision are
 * ported. ORM searches, the QRIS RPC, logging and the payment registration are
 * supplied by the caller (see `kioskQrSettlementPlan`).
 */
import { isKioskQris, type KioskPaymentMethod } from './payment-method';
import { KIOSK_QR_NO_OPEN_ORDER_MESSAGE, type KioskQrStatus } from './qr-transactions';

/** The `pos.order` fields these decisions read. */
export interface KioskOrder {
  readonly id: number;
  readonly uuid: string;
  readonly state: string;
  readonly amountTotal: number;
}

/** `This payment method does not use QRIS QR code payments.` (pos_payment_method.py:152,171). */
export const KIOSK_QRIS_INVALID_METHOD_MESSAGE =
  'This payment method does not use QRIS QR code payments.';

export interface KioskQrCreateDeps {
  /** `_kiosk_qr_find_order`: null when no open order matches. */
  findOrder(orderUuid: string): KioskOrder | null;
  /** `_kiosk_qr_fetch_status`; may throw when the acquirer is unreachable. */
  fetchStatus(order: KioskOrder): KioskQrStatus;
  /** `_kiosk_qr_generate`: the QR content and its remaining seconds. */
  generate(order: KioskOrder): { readonly qrContent: string; readonly expiresIn: number };
}

export type KioskQrCreateOutcome =
  | { readonly kind: 'invalid-method'; readonly message: string }
  | { readonly kind: 'order-not-found'; readonly message: string }
  /** A QR issued earlier was paid: the caller must settle the order. */
  | { readonly kind: 'paid'; readonly order: KioskOrder }
  | {
      readonly kind: 'qr';
      readonly order: KioskOrder;
      readonly qrContent: string;
      readonly expiresIn: number;
    };

/**
 * `kiosk_qr_create_payment` (pos_payment_method.py:143-161): reject a non-QRIS
 * method, find the open order, settle instead of issuing a second QR when an
 * earlier one was paid after all, otherwise generate a QR.
 */
export function kioskQrCreatePayment(
  paymentMethod: KioskPaymentMethod,
  orderUuid: string,
  deps: KioskQrCreateDeps,
): KioskQrCreateOutcome {
  if (!isKioskQris(paymentMethod)) {
    return { kind: 'invalid-method', message: KIOSK_QRIS_INVALID_METHOD_MESSAGE };
  }
  const order = deps.findOrder(orderUuid);
  if (order === null) {
    return { kind: 'order-not-found', message: KIOSK_QR_NO_OPEN_ORDER_MESSAGE };
  }
  if (deps.fetchStatus(order) === 'paid') {
    return { kind: 'paid', order };
  }
  const generated = deps.generate(order);
  return { kind: 'qr', order, qrContent: generated.qrContent, expiresIn: generated.expiresIn };
}

export interface KioskQrPollDeps {
  findOrder(orderUuid: string): KioskOrder | null;
  fetchStatus(order: KioskOrder): KioskQrStatus;
  /**
   * Whether the thrown error is a business error the kiosk should retry:
   * Odoo catches `(UserError, ValidationError)` (pos_payment_method.py:176).
   */
  isRecoverableStatusError(error: unknown): boolean;
}

export type KioskQrPollOutcome =
  | { readonly kind: 'invalid-method'; readonly message: string }
  | { readonly kind: 'order-not-found'; readonly message: string }
  | {
      readonly kind: 'status';
      readonly status: KioskQrStatus;
      /** Odoo settles the order only for a paid status (pos_payment_method.py:186-187). */
      readonly settle: boolean;
      /** True when an acquirer error was swallowed into `pending`. */
      readonly recoveredError: boolean;
    };

/**
 * `kiosk_qr_poll_payment` (pos_payment_method.py:163-188): a recoverable
 * status error becomes `pending` so a live payment is never failed by a
 * network blip; any other error propagates. A paid status asks the caller to
 * settle the order.
 *
 * The caller owns the warning log (pos_payment_method.py:180-183).
 */
export function kioskQrPollPayment(
  paymentMethod: KioskPaymentMethod,
  orderUuid: string,
  deps: KioskQrPollDeps,
): KioskQrPollOutcome {
  if (!isKioskQris(paymentMethod)) {
    return { kind: 'invalid-method', message: KIOSK_QRIS_INVALID_METHOD_MESSAGE };
  }
  const order = deps.findOrder(orderUuid);
  if (order === null) {
    return { kind: 'order-not-found', message: KIOSK_QR_NO_OPEN_ORDER_MESSAGE };
  }

  let status: KioskQrStatus;
  try {
    status = deps.fetchStatus(order);
  } catch (error) {
    if (!deps.isRecoverableStatusError(error)) {
      throw error;
    }
    return { kind: 'status', status: 'pending', settle: false, recoveredError: true };
  }
  return { kind: 'status', status, settle: status === 'paid', recoveredError: false };
}
