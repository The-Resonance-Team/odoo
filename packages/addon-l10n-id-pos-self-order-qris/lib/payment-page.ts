/**
 * The kiosk `PaymentPage` patch decisions
 * (odoo-old/addons/l10n_id_pos_self_order_qris/static/src/payment/payment_page.js
 * and payment_page.xml).
 *
 * The display predicates, countdown formatting/tick and failure plan are
 * ported. Owl lifecycle hooks, timers, notifications and rendering stay in the
 * caller.
 */

/** `If you have already paid, tap Retry and we will check your payment again.` (payment_page.js:72). */
export const QRIS_RETRY_HINT =
  'If you have already paid, tap Retry and we will check your payment again.';

/**
 * `showQrCode` (payment_page.js:18-23): for a kiosk QRIS method the QR is
 * shown only when one exists; every other method keeps the base getter.
 */
export function showQrCode(
  kioskQris: boolean,
  qrCode: string | null | undefined,
  baseValue: boolean,
): boolean {
  return kioskQris ? Boolean(qrCode) : baseValue;
}

/**
 * `formattedQrCountdown` (payment_page.js:86-88):
 * `Duration.fromObject({ seconds }).toFormat('m:ss')`. Luxon shifts the
 * duration to the two units in the format, so minutes are total minutes
 * (3600 s is `60:00`) and seconds are zero-padded.
 */
export function formatQrCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds - minutes * 60;
  return `${minutes}:${String(remaining).padStart(2, '0')}`;
}

export type QrCountdownDisplay =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'remaining'; readonly text: string }
  | { readonly kind: 'expired'; readonly text: string };

/**
 * The countdown paragraph (payment_page.xml:6-14): hidden while there is no
 * countdown or after a payment error, `Time remaining: m:ss` while positive,
 * `Payment expired` at zero. The translation call is not ported.
 */
export function qrCountdownDisplay(
  seconds: number | null,
  paymentError: boolean,
): QrCountdownDisplay {
  if (seconds === null || paymentError) {
    return { kind: 'hidden' };
  }
  if (seconds > 0) {
    return { kind: 'remaining', text: `Time remaining: ${formatQrCountdown(seconds)}` };
  }
  return { kind: 'expired', text: 'Payment expired' };
}

export interface QrTimerTick {
  readonly remaining: number;
  /** `remaining <= 0` clears the interval (payment_page.js:98-101). */
  readonly stop: boolean;
}

/**
 * One `_startQrTimer` tick (payment_page.js:95-102): whole seconds left,
 * rounded up and never negative.
 */
export function qrTimerTick(deadline: number, now: number): QrTimerTick {
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  return { remaining, stop: remaining <= 0 };
}

export interface QrPaymentFailedPlan {
  readonly clearQrCode: true;
  readonly stopQrPayment: true;
  readonly paymentError: true;
  readonly notification: {
    readonly message: string;
    readonly title: string;
    readonly type: 'danger';
  };
}

/**
 * `_onQrPaymentFailed` (payment_page.js:63-78): take the no-longer-honoured
 * QR off screen, stop polling, flag the error and offer Retry with the failure
 * as the notification title.
 */
export function qrPaymentFailedPlan(error: string): QrPaymentFailedPlan {
  return {
    clearQrCode: true,
    stopQrPayment: true,
    paymentError: true,
    notification: { message: QRIS_RETRY_HINT, title: error, type: 'danger' },
  };
}
