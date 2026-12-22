// Pure port of the Indonesia POS QR popup decisions.
//
// Source: odoo-old/addons/l10n_id_pos/static/src/app/models/pos_payment.js and
// static/src/app/components/popups/qr_code_popup.js (Odoo 20 @ 67611077d3ee).
// Owl props, the dialog service, the RPC and the button disabling stay in the
// caller: these functions decide the props and the dialog to show.

/** A plain props object; keys keep Odoo's camelCase names. */
export type QrProps = Readonly<Record<string, unknown>>;

export interface PosPaymentQrIds {
  /** `payment_method_id.id`. */
  readonly paymentMethodId: number | null | undefined;
  /** `pos_order_id.uuid`. */
  readonly orderUuid: string | null | undefined;
}

/**
 * `PosPayment.getQrPopupProps` (pos_payment.js:5-19): the base props plus only
 * the ids the QR popup needs, merged into the existing paymentMethod and order
 * objects so nothing else from the base is lost. A falsy base object spreads
 * as empty, like Odoo's `base.paymentMethod || {}`.
 */
export function posQrPopupProps(base: QrProps, ids: PosPaymentQrIds): QrProps {
  return {
    ...base,
    paymentMethod: {
      ...((base['paymentMethod'] as QrProps | null | undefined) || {}),
      id: ids.paymentMethodId,
    },
    order: {
      ...((base['order'] as QrProps | null | undefined) || {}),
      uuid: ids.orderUuid,
    },
  };
}

export interface QrisDialogMessage {
  readonly title: string;
  readonly body: string;
}

/** `AlertDialog` title and body (qr_code_popup.js:24-27). */
export const QRIS_VERIFICATION_ERROR_DIALOG: QrisDialogMessage = {
  title: 'Verification Error',
  body: "We couldn't verify the QRIS payment. Please try again.",
};

/** `AlertDialog` title and body when the RPC throws (qr_code_popup.js:42-45). */
export const QRIS_VERIFICATION_FAILURE_DIALOG: QrisDialogMessage = {
  title: 'Failure',
  body: 'Failure to verify QRIS payment status',
};

/** `AlertDialog` title and body when the status is unpaid (qr_code_popup.js:51-54). */
export const QRIS_UNPAID_DIALOG: QrisDialogMessage = {
  title: 'Payment Status Update',
  body: 'Payment Status returns unpaid',
};

export interface QrisConfirmTarget {
  /** `props.paymentMethod?.id`; Odoo's `!` guard rejects 0 and unset alike. */
  readonly paymentMethodId?: number | null;
  /** `props.order?.uuid`; an empty string is rejected too. */
  readonly orderUuid?: string | null;
}

export type QrisConfirmRequest =
  /** The RPC may run with these arguments. */
  | { readonly kind: 'request'; readonly paymentMethodId: number; readonly orderUuid: string }
  /** Odoo shows the dialog and returns false without calling the RPC. */
  | { readonly kind: 'blocked'; readonly dialog: QrisDialogMessage };

/**
 * `QRPopup.confirm` before the RPC (qr_code_popup.js:23-30): the popup needs a
 * payment method id and an order uuid, otherwise it reports a verification
 * error and stops.
 */
export function qrisConfirmRequest(target: QrisConfirmTarget): QrisConfirmRequest {
  if (!target.paymentMethodId || !target.orderUuid) {
    return { kind: 'blocked', dialog: QRIS_VERIFICATION_ERROR_DIALOG };
  }
  return {
    kind: 'request',
    paymentMethodId: target.paymentMethodId,
    orderUuid: target.orderUuid,
  };
}

/**
 * The RPC result: `ok: false` is the catch branch (a rejection, including the
 * server's UserError), otherwise `result` is the resolved value.
 */
export type QrisVerificationResponse =
  | { readonly ok: false }
  | { readonly ok: true; readonly result: unknown };

export type QrisConfirmOutcome =
  /** `super.confirm()` runs. */
  | { readonly kind: 'proceed' }
  /** Odoo shows the dialog, re-enables the buttons and returns false. */
  | { readonly kind: 'blocked'; readonly dialog: QrisDialogMessage };

/**
 * `QRPopup.confirm` after the RPC (qr_code_popup.js:35-59): a thrown call shows
 * the failure dialog, a falsy result shows the unpaid dialog (JavaScript
 * truthiness, hence `unknown`), and anything truthy proceeds.
 */
export function qrisConfirmOutcome(response: QrisVerificationResponse): QrisConfirmOutcome {
  if (!response.ok) {
    return { kind: 'blocked', dialog: QRIS_VERIFICATION_FAILURE_DIALOG };
  }
  if (!response.result) {
    return { kind: 'blocked', dialog: QRIS_UNPAID_DIALOG };
  }
  return { kind: 'proceed' };
}
