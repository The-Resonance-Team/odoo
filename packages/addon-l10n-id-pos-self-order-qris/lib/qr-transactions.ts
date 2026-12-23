/**
 * `l10n_id.qris.transaction` queries and the kiosk countdown
 * (odoo-old/addons/l10n_id_pos_self_order_qris/models/pos_payment_method.py:79-134).
 *
 * The search domains, ordering, countdown and status decision are ported; the
 * ORM search and the QRIS status RPC stay in the caller/ledger.
 */
import { KIOSK_QRIS_TIMEOUT_SECONDS, KIOSK_QR_TRANSACTION_ORDER } from './constants';
import type { PosDomainLeaf } from './domain';

export interface KioskQrTransactionQuery {
  readonly domain: readonly PosDomainLeaf[];
  readonly order: typeof KIOSK_QR_TRANSACTION_ORDER;
}

/**
 * `_kiosk_qr_transactions` (pos_payment_method.py:79-95): every QR issued for
 * this order and amount, newest first. `qris_amount` is compared with
 * `int(order.amount_total)`, so the amount is truncated toward zero. The
 * search itself is not ported.
 */
export function kioskQrTransactionQuery(
  orderUuid: string,
  amountTotal: number,
): KioskQrTransactionQuery {
  return {
    domain: [
      { type: 'leaf', field: 'model', operator: '=', value: 'pos.order' },
      { type: 'leaf', field: 'model_id', operator: '=', value: orderUuid },
      { type: 'leaf', field: 'qris_amount', operator: '=', value: Math.trunc(amountTotal) },
    ],
    order: KIOSK_QR_TRANSACTION_ORDER,
  };
}

/** `No open order found for this payment.` (pos_payment_method.py:198). */
export const KIOSK_QR_NO_OPEN_ORDER_MESSAGE = 'No open order found for this payment.';

export interface KioskOrderQuery {
  readonly domain: readonly PosDomainLeaf[];
  readonly limit: 1;
}

/**
 * `_kiosk_qr_find_order` (pos_payment_method.py:190-199): the order is looked
 * up by uuid among the payment method's configs, ignoring closed sessions,
 * with `limit=1`. The search is not ported; a caller with no record uses
 * `KIOSK_QR_NO_OPEN_ORDER_MESSAGE`.
 */
export function kioskQrOrderQuery(
  orderUuid: string,
  configIds: readonly number[],
): KioskOrderQuery {
  return {
    domain: [
      { type: 'leaf', field: 'uuid', operator: '=', value: orderUuid },
      { type: 'leaf', field: 'config_id', operator: 'in', value: configIds },
      { type: 'leaf', field: 'session_id.state', operator: '!=', value: 'closed' },
    ],
    limit: 1,
  };
}

/** A QRIS transaction as the countdown and status decisions read it. */
export interface KioskQrTransaction {
  readonly paid: boolean;
  readonly createdAt: Date;
}

/**
 * `_kiosk_qr_expires_in` (pos_payment_method.py:97-110): seconds left before the
 * QR expires, counted from the acquirer's creation time. With no transaction
 * the full timeout is returned; `int(age)` truncates toward zero, and the
 * result never goes below zero.
 */
export function kioskQrExpiresIn(now: Date, latestTransactionCreatedAt: Date | null): number {
  if (latestTransactionCreatedAt === null) {
    return KIOSK_QRIS_TIMEOUT_SECONDS;
  }
  const ageSeconds = (now.getTime() - latestTransactionCreatedAt.getTime()) / 1000;
  return Math.max(0, KIOSK_QRIS_TIMEOUT_SECONDS - Math.trunc(ageSeconds));
}

export type KioskQrStatus = 'pending' | 'paid' | 'expired';

export interface KioskQrStatusInput {
  readonly now: Date;
  /** Newest first, exactly as `kioskQrTransactionQuery` orders them. */
  readonly transactions: readonly KioskQrTransaction[];
  /**
   * `transactions._l10n_id_get_qris_qr_statuses()`; it may throw when the
   * acquirer is unreachable (pos_payment_method.py:126-129).
   */
  readonly fetchStatuses: () => { readonly paid: boolean };
}

/**
 * `_kiosk_qr_fetch_status` (pos_payment_method.py:112-134): no QR is
 * `expired`; any transaction already marked paid is `paid`; otherwise the
 * acquirer's aggregate decides, and only an age strictly over the timeout is
 * `expired`. Errors from `fetchStatuses` propagate, as in Odoo.
 */
export function kioskQrFetchStatus(input: KioskQrStatusInput): KioskQrStatus {
  if (input.transactions.length === 0) {
    return 'expired';
  }
  if (input.transactions.some((transaction) => transaction.paid)) {
    return 'paid';
  }
  if (input.fetchStatuses().paid) {
    return 'paid';
  }
  const ageMs = input.now.getTime() - input.transactions[0].createdAt.getTime();
  if (ageMs > KIOSK_QRIS_TIMEOUT_SECONDS * 1000) {
    return 'expired';
  }
  return 'pending';
}
