/**
 * The kiosk `PaymentQris` client decisions
 * (odoo-old/addons/l10n_id_pos_self_order_qris/static/src/payment/payment_qris.js).
 *
 * The deadline, poll stage decisions and RPC request shape are ported. Timers,
 * the actual RPC and the QR data URL rendering stay in the caller.
 */
import { QRIS_FALLBACK_TIMEOUT_MS } from './constants';

/**
 * `createQrCode` deadline (payment_qris.js:44-45): the server's remaining
 * seconds in milliseconds, or the 180 s fallback when `expires_in` is
 * undefined (zero is a real value and stays zero).
 */
export function qrisDeadline(now: number, expiresIn: number | undefined): number {
  return now + (expiresIn === undefined ? QRIS_FALLBACK_TIMEOUT_MS : expiresIn * 1000);
}

/** What `kiosk_qr_create_payment` returned, as `createQrCode` destructures it. */
export interface QrisCreateResponse {
  readonly paid?: boolean;
  readonly qr_content?: string;
  readonly expires_in?: number;
}

export type QrisCreateOutcome =
  /** An earlier QR was paid: nothing is displayed and the server settles the order. */
  | { readonly kind: 'already-paid' }
  | {
      readonly kind: 'qr';
      readonly qrContent: string | undefined;
      readonly deadline: number;
    };

/**
 * `PaymentQris.createQrCode` up to the data URL (payment_qris.js:39-47): a paid
 * response wins over any QR content; otherwise the deadline is recorded and
 * the raw content is handed to the renderer.
 */
export function qrisCreateOutcome(now: number, response: QrisCreateResponse): QrisCreateOutcome {
  if (response.paid) {
    return { kind: 'already-paid' };
  }
  return {
    kind: 'qr',
    qrContent: response.qr_content,
    deadline: qrisDeadline(now, response.expires_in),
  };
}

/** One decision of the poll loop, mirroring the branches of `_poll`. */
export type QrisPollAction =
  | { readonly type: 'ignore' }
  | { readonly type: 'call' }
  | { readonly type: 'reschedule' }
  | { readonly type: 'stop' }
  | { readonly type: 'fail'; readonly message: string };

/** `Payment timed out` (payment_qris.js:82). */
export const QRIS_TIMEOUT_MESSAGE = 'Payment timed out';

/** `Payment expired` (payment_qris.js:107). */
export const QRIS_EXPIRED_MESSAGE = 'Payment expired';

export interface QrisPollBeforeInput {
  readonly watching: boolean;
  readonly now: number;
  readonly deadline: number;
}

/**
 * `_poll` before the RPC (payment_qris.js:75-84): a stopped poll does
 * nothing, an expired deadline fails, otherwise the status is fetched. The
 * deadline is strict: exactly at the deadline the call still happens.
 */
export function qrisPollBeforeCall(input: QrisPollBeforeInput): QrisPollAction {
  if (!input.watching) {
    return { type: 'ignore' };
  }
  if (input.now > input.deadline) {
    return { type: 'fail', message: QRIS_TIMEOUT_MESSAGE };
  }
  return { type: 'call' };
}

export interface QrisPollAfterInput {
  /** Whether the watcher is still active after the RPC returned. */
  readonly watching: boolean;
  readonly status: string;
}

/**
 * `_poll` after a successful RPC (payment_qris.js:96-107): a stopped
 * watcher ignores the answer, `pending` polls again, `paid` stops, and any
 * other status (the server's `expired`) fails.
 */
export function qrisPollAfterCall(input: QrisPollAfterInput): QrisPollAction {
  if (!input.watching) {
    return { type: 'ignore' };
  }
  if (input.status === 'pending') {
    return { type: 'reschedule' };
  }
  if (input.status === 'paid') {
    return { type: 'stop' };
  }
  return { type: 'fail', message: QRIS_EXPIRED_MESSAGE };
}

/**
 * `_poll` after a failed RPC (payment_qris.js:89-93): retry while watching,
 * otherwise ignore.
 */
export function qrisPollAfterError(watching: boolean): QrisPollAction {
  return watching ? { type: 'reschedule' } : { type: 'ignore' };
}

/** `/kiosk/payment_method_action/` (payment_qris.js:117). */
export const KIOSK_PAYMENT_ACTION_PATH_PREFIX = '/kiosk/payment_method_action/';

export interface QrisRpcRequest {
  readonly path: string;
  readonly params: {
    readonly access_token: string;
    readonly args: readonly [readonly [number], string];
    readonly kwargs: Readonly<Record<string, never>>;
  };
  readonly options: { readonly silent: true };
}

/**
 * `PaymentQris._call` (payment_qris.js:115-125): the RPC path, payload and
 * silent option. The request itself is not sent.
 */
export function qrisRpcRequest(
  action: string,
  accessToken: string,
  paymentMethodId: number,
  orderUuid: string,
): QrisRpcRequest {
  return {
    path: `${KIOSK_PAYMENT_ACTION_PATH_PREFIX}${action}`,
    params: {
      access_token: accessToken,
      args: [[paymentMethodId], orderUuid],
      kwargs: {},
    },
    options: { silent: true },
  };
}
