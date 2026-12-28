/**
 * Pure decisions for the Odoo 20 `pos_self_order_qfpay` bridge
 * (pos_self_order_qfpay/models/pos_payment_method.py).
 *
 * The addon overrides `pos.payment.method._qfpay_handle_webhook`: in kiosk
 * self-ordering mode it consumes QFPay payment webhooks itself instead of the
 * base `pos_qfpay` notifier, records the payment on the matching POS order,
 * marks it paid, and reports the result to the self-order UI.
 */

/** POS order fields read by the webhook decision. */
export type QfpayWebhookOrder = {
  id: number;
  uuid: string;
  amountTotal: number;
};

/** Input for the webhook decision, already extracted from Odoo records/payload. */
export type QfpayWebhookInput = {
  /** `pos.config.self_ordering_mode` for the notified config. */
  selfOrderingMode: string | null | undefined;
  /** `data['notify_type']` (missing key treated as absent). */
  notifyType: string | null | undefined;
  /** `data['status']` from the QFPay payload. */
  status: string | null | undefined;
  /** The webhook UUID used to locate the POS order. */
  orderUuid: string;
  /** The POS order found by UUID, or null when no order matches. */
  order: QfpayWebhookOrder | null;
  /** The payment method id receiving the webhook (`self.id`). */
  paymentMethodId: number;
  /** Payment timestamp to record (Odoo uses `fields.Datetime.now()`). */
  paymentDate: string;
  /** QFPay channel serial number (`data['chnlsn']`). */
  channelSerialNumber: string | null | undefined;
  /** QFPay system serial number / transaction id (`data['syssn']`). */
  systemSerialNumber: string | null | undefined;
};

/** Payment values written by `order.add_payment(...)` on a successful webhook. */
export type QfpayPaymentValues = {
  amount: number;
  paymentDate: string;
  paymentMethodId: number;
  paymentRefNo: string | null | undefined;
  transactionId: string | null | undefined;
  posOrderId: number;
};

/**
 * Result of deciding how a QFPay webhook should be handled.
 *
 * - `delegate_to_base`: non-kiosk mode; caller must delegate to the base
 *   `pos_qfpay` handler (`super()._qfpay_handle_webhook`), which notifies
 *   `QFPAY_LATEST_RESPONSE`.
 * - `ignored`: kiosk mode but the notification is not a payment event.
 * - `mark_paid`: kiosk payment succeeded (`status == "1"`) and the order was
 *   found; caller records the payment, marks the order paid, then sends the
 *   `"Success"` payment result.
 * - `order_not_found`: kiosk payment succeeded but no order matched the UUID;
 *   the Odoo source performs no action in this case.
 * - `notify_failure`: kiosk payment did not succeed; Odoo sends
 *   `_send_payment_result("fail")`. The source references `order` without
 *   looking it up in this branch, so the caller cannot identify an order from
 *   this decision alone (see `sourceOrderLookupMissing`).
 */
export type QfpayWebhookDecision =
  | { kind: "delegate_to_base" }
  | { kind: "ignored" }
  | { kind: "mark_paid"; orderId: number; payment: QfpayPaymentValues; notify: "Success" }
  | { kind: "order_not_found" }
  | { kind: "notify_failure"; notify: "fail"; sourceOrderLookupMissing: true };

/** True when the config is in kiosk self-ordering mode. */
export function isKioskSelfOrderingMode(
  mode: string | null | undefined,
): boolean {
  return mode === "kiosk";
}

/** Build the `add_payment` payload used by the successful kiosk webhook path. */
export function buildQfpayPaymentValues(input: {
  order: QfpayWebhookOrder;
  paymentMethodId: number;
  paymentDate: string;
  channelSerialNumber: string | null | undefined;
  systemSerialNumber: string | null | undefined;
}): QfpayPaymentValues {
  return {
    amount: input.order.amountTotal,
    paymentDate: input.paymentDate,
    paymentMethodId: input.paymentMethodId,
    paymentRefNo: input.channelSerialNumber,
    transactionId: input.systemSerialNumber,
    posOrderId: input.order.id,
  };
}

/**
 * Decide the effect of a QFPay webhook for a POS self-order kiosk.
 *
 * Mirrors `_qfpay_handle_webhook` (odoo-old/addons/pos_self_order_qfpay,
 * models/pos_payment_method.py): delegate when not kiosk; ignore non-payment
 * notifications; on status `"1"` record payment + mark paid + notify success
 * when the order exists; otherwise notify failure.
 */
export function decideQfpayWebhook(
  input: QfpayWebhookInput,
): QfpayWebhookDecision {
  if (!isKioskSelfOrderingMode(input.selfOrderingMode)) {
    return { kind: "delegate_to_base" };
  }

  if (input.notifyType !== "payment") {
    return { kind: "ignored" };
  }

  if (input.status === "1") {
    if (!input.order) {
      return { kind: "order_not_found" };
    }
    return {
      kind: "mark_paid",
      orderId: input.order.id,
      payment: buildQfpayPaymentValues({
        order: input.order,
        paymentMethodId: input.paymentMethodId,
        paymentDate: input.paymentDate,
        channelSerialNumber: input.channelSerialNumber,
        systemSerialNumber: input.systemSerialNumber,
      }),
      notify: "Success",
    };
  }

  return {
    kind: "notify_failure",
    notify: "fail",
    sourceOrderLookupMissing: true,
  };
}
