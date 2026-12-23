/**
 * Constants of Odoo 20's `l10n_id_pos_self_order_qris`.
 *
 * Source: odoo-old/addons/l10n_id_pos_self_order_qris (Odoo 20 @ 67611077d3ee).
 */

/** `KIOSK_QRIS_TIMEOUT` (models/pos_payment_method.py:11): seconds a kiosk QR stays valid. */
export const KIOSK_QRIS_TIMEOUT_SECONDS = 180;

/**
 * `KIOSK_QRIS_REUSE_WINDOW` (models/pos_payment_method.py:13-16): the reuse window
 * handed to `_get_qr_vals`, 30 s below the timeout so a retry can still be paid.
 */
export const KIOSK_QRIS_REUSE_WINDOW_SECONDS = KIOSK_QRIS_TIMEOUT_SECONDS - 30;

/** The two self-order actions the addon allows (models/pos_payment_method.py:136-141). */
export const KIOSK_QR_ACTIONS = ['kiosk_qr_create_payment', 'kiosk_qr_poll_payment'] as const;

export type KioskQrAction = (typeof KIOSK_QR_ACTIONS)[number];

/** `_kiosk_qr_transactions` search order (models/pos_payment_method.py:91-95). */
export const KIOSK_QR_TRANSACTION_ORDER = 'qris_creation_datetime desc';

/** `QRIS_FALLBACK_TIMEOUT` (static/src/payment/payment_qris.js:5), in milliseconds. */
export const QRIS_FALLBACK_TIMEOUT_MS = 180_000;

/** `QRIS_POLL_INTERVAL` (static/src/payment/payment_qris.js:6), in milliseconds. */
export const QRIS_POLL_INTERVAL_MS = 3000;

/** `QRIS_QR_SIZE` (static/src/payment/payment_qris.js:7); QR rendering is not ported. */
export const QRIS_QR_SIZE = { width: 400, height: 400 } as const;
