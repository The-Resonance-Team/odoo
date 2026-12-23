/**
 * `_kiosk_qr_generate`
 * (odoo-old/addons/l10n_id_pos_self_order_qris/models/pos_payment_method.py:49-77).
 *
 * The validation order, QRIS context and expires_in decision are ported. The
 * bank account's QR payload builder lives in the `l10n_id` parent, so it is a
 * dependency of this function (`KioskQrBankSource`) rather than duplicated
 * here; the QR image is rendered by the kiosk and is out of scope.
 */
import { KIOSK_QRIS_REUSE_WINDOW_SECONDS } from './constants';
import { kioskQrExpiresIn } from './qr-transactions';

/** The context l10n_id's `_get_qr_vals` reads for a kiosk QR (pos_payment_method.py:68-72). */
export interface KioskQrContext {
  readonly qris_model: 'pos.order';
  readonly qris_model_id: string;
  readonly qris_max_reuse_seconds: number;
}

/**
 * The `with_context(...)` values of `_kiosk_qr_generate`
 * (pos_payment_method.py:68-72): the order is stored against the pos.order
 * uuid and an already displayed QR may be reused inside the reuse window.
 */
export function kioskQrContext(orderUuid: string): KioskQrContext {
  return {
    qris_model: 'pos.order',
    qris_model_id: orderUuid,
    qris_max_reuse_seconds: KIOSK_QRIS_REUSE_WINDOW_SECONDS,
  };
}

export interface KioskQrGenerateInput<Currency> {
  readonly amountTotal: number;
  /** `order.currency_id`, passed through to the bank helpers. */
  readonly currency: Currency;
  /** `order.name`, the free communication. */
  readonly orderName: string;
  readonly orderUuid: string;
  /** The clock reading used by `_kiosk_qr_expires_in`. */
  readonly now: Date;
  /**
   * The newest transaction's creation time for this order, read after the QR
   * was requested: `_get_qr_vals` may register or reuse a transaction first.
   */
  readonly latestTransactionCreatedAt: () => Date | null;
}

/**
 * The parts of `res.partner.bank` the addon calls (pos_payment_method.py:59-72).
 * They belong to the `l10n_id` parent package; the caller supplies them.
 */
export interface KioskQrBankSource<Currency> {
  errorMessagesForQr(qrMethod: 'id_qr', isOnline: false, currency: Currency): string | null;
  checkForQrCodeErrors(
    qrMethod: 'id_qr',
    amount: number,
    currency: Currency,
    isOnline: false,
    freeCommunication: string,
    structuredCommunication: string,
  ): string | null;
  getQrVals(
    context: KioskQrContext,
    qrMethod: 'id_qr',
    amount: number,
    currency: Currency,
    isOnline: false,
    freeCommunication: string,
    structuredCommunication: string,
  ): string;
}

export type KioskQrGenerateOutcome =
  | { readonly kind: 'error'; readonly message: string }
  | {
      readonly kind: 'qr';
      readonly qrContent: string;
      readonly expiresIn: number;
      readonly context: KioskQrContext;
    };

/**
 * `_kiosk_qr_generate` (pos_payment_method.py:49-77): the bank error message is
 * checked first, then the QR code errors, then the QR content is requested
 * with the kiosk context, and finally the remaining seconds are computed.
 * Odoo raises `ValidationError`; the rewrite returns it as an `error`
 * outcome. An empty error string is falsy in both languages.
 */
export function kioskQrGenerate<Currency>(
  input: KioskQrGenerateInput<Currency>,
  source: KioskQrBankSource<Currency>,
): KioskQrGenerateOutcome {
  const error = source.errorMessagesForQr('id_qr', false, input.currency);
  if (error) {
    return { kind: 'error', message: error };
  }
  const checkError = source.checkForQrCodeErrors(
    'id_qr',
    input.amountTotal,
    input.currency,
    false,
    input.orderName,
    '',
  );
  if (checkError) {
    return { kind: 'error', message: checkError };
  }

  const context = kioskQrContext(input.orderUuid);
  const qrContent = source.getQrVals(
    context,
    'id_qr',
    input.amountTotal,
    input.currency,
    false,
    input.orderName,
    '',
  );
  return {
    kind: 'qr',
    qrContent,
    expiresIn: kioskQrExpiresIn(input.now, input.latestTransactionCreatedAt()),
    context,
  };
}
