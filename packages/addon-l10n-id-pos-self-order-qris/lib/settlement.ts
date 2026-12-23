/**
 * `_kiosk_qr_settle`
 * (odoo-old/addons/l10n_id_pos_self_order_qris/models/pos_payment_method.py:201-224).
 *
 * The plan is ported: a draft order gets one payment for its full total and is
 * marked paid; the kiosk is told `Success` either way. `add_payment`,
 * `action_pos_order_paid` and the bus notification are ORM side effects and
 * stay in the caller/ledger.
 */

/** The `pos.order` fields the settlement plan reads. */
export interface KioskQrSettlementOrder {
  readonly id: number;
  readonly state: string;
  readonly amountTotal: number;
}

/** The payment values passed to `order.add_payment` (pos_payment_method.py:217-222). */
export interface KioskQrPaymentValues {
  readonly amount: number;
  readonly payment_date: Date;
  readonly payment_method_id: number;
  readonly pos_order_id: number;
}

export interface KioskQrSettlementPlan {
  readonly registerPayment: boolean;
  readonly payment: KioskQrPaymentValues | null;
  readonly markOrderPaid: boolean;
  /** `order._send_payment_result("Success")` is sent even for an already paid order. */
  readonly sendPaymentResult: 'Success';
}

/**
 * `_kiosk_qr_settle` (pos_payment_method.py:201-224): only a draft order is
 * charged; an order in any other state skips straight to the kiosk
 * notification, which is re-sent so a client that missed it is not left
 * waiting.
 */
export function kioskQrSettlementPlan(
  order: KioskQrSettlementOrder,
  paymentMethodId: number,
  now: Date,
): KioskQrSettlementPlan {
  if (order.state !== 'draft') {
    return {
      registerPayment: false,
      payment: null,
      markOrderPaid: false,
      sendPaymentResult: 'Success',
    };
  }
  return {
    registerPayment: true,
    payment: {
      amount: order.amountTotal,
      payment_date: now,
      payment_method_id: paymentMethodId,
      pos_order_id: order.id,
    },
    markOrderPaid: true,
    sendPaymentResult: 'Success',
  };
}
