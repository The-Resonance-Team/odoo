// Pure port of the Indonesia POS QRIS payment-status verification.
//
// Source: odoo-old/addons/l10n_id_pos/models/pos_payment_method.py (Odoo 20 @
// 67611077d3ee). The ORM transaction lookup, the QRIS status RPC and the
// UserError raise stay in the caller: these functions decide the outcome.

/** The UserError message (pos_payment_method.py:18). */
export const QRIS_MISSING_TRANSACTION_MESSAGE =
  'No QRIS transaction record is found based on this order';

export interface QrisPaymentMethodConfig {
  /** `payment_method_type`; only 'bank_qr_code' uses a bank QR code. */
  readonly paymentMethodType: string | null | undefined;
  /** `qr_code_method`; 'id_qr' is the Indonesian QRIS method. */
  readonly qrCodeMethod: string | null | undefined;
}

/**
 * `l10n_id_verify_qris_status` guard (pos_payment_method.py:14-15): a payment
 * method that is not a bank QR code, or whose QR method is not QRIS, is not
 * verified and Odoo answers True.
 */
export function isQrisVerificationNeeded(config: QrisPaymentMethodConfig): boolean {
  return config.paymentMethodType === 'bank_qr_code' && config.qrCodeMethod === 'id_qr';
}

/**
 * `_get_latest_transaction('pos.order', trx_uuid)` followed by
 * `_l10n_id_get_qris_qr_statuses()` (pos_payment_method.py:16-21), without the
 * ORM. `paid` is the aggregate's 'paid' key; the aggregate itself is ported by
 * the l10n_id package.
 */
export type QrisLatestTransaction =
  | { readonly found: false }
  | { readonly found: true; readonly paid: boolean };

export type QrisVerificationOutcome =
  /** Odoo returns True because the payment method does not use QRIS. */
  | { readonly kind: 'skipped' }
  /** Odoo raises UserError with this message. */
  | { readonly kind: 'missing-transaction'; readonly message: string }
  /** Odoo returns the aggregate's paid flag. */
  | { readonly kind: 'verified'; readonly paid: boolean };

/**
 * `l10n_id_verify_qris_status` (pos_payment_method.py:9-21). The transaction
 * lookup is a callback so it only runs after the guard, exactly like Odoo; a
 * missing transaction is reported (Odoo raises) instead of verified.
 */
export function verifyQrisPaymentStatus(
  config: QrisPaymentMethodConfig,
  lookupLatestTransaction: () => QrisLatestTransaction,
): QrisVerificationOutcome {
  if (!isQrisVerificationNeeded(config)) {
    return { kind: 'skipped' };
  }
  const transaction = lookupLatestTransaction();
  if (!transaction.found) {
    return { kind: 'missing-transaction', message: QRIS_MISSING_TRANSACTION_MESSAGE };
  }
  return { kind: 'verified', paid: transaction.paid };
}
