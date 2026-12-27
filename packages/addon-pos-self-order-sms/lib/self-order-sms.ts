// Pure port of pos_self_order_sms self-order SMS receipt decisions.
// Source: odoo-old/addons/pos_self_order_sms/models/pos_order.py and
//   models/pos_preset.py (pinned 67611077d3ee).
// The ORM super call, action_sent_message_on_sms, the UserError catch, the
// logger, the preset data and the frontend asset are out of scope.

/** pos.order.source values that identify a self-order placed by the customer. */
export const SELF_ORDER_SMS_SOURCES = ['mobile', 'kiosk'] as const;

export type SelfOrderSource = (typeof SELF_ORDER_SMS_SOURCES)[number];

/** The model the SMS receipt template is restricted to (pos.preset domain). */
export const SMS_RECEIPT_TEMPLATE_MODEL = 'pos.order';

/** The pos.preset field added by pos_self_order_sms. */
export const SMS_RECEIPT_TEMPLATE_FIELD = 'sms_receipt_template_id';

export interface SelfOrderSmsOrder {
  readonly id: bigint;
  /** pos.order.name, used in the warning log on send failure. */
  readonly name: string;
  /** pos.order.source: 'mobile', 'kiosk', 'pos', ... ; null when unset. */
  readonly source: string | null;
  /** pos.order.mobile; null or '' when the customer gave no number. */
  readonly mobile: string | null;
  /** pos.preset.sms_receipt_template_id; null when no template is configured. */
  readonly smsReceiptTemplateId: bigint | null;
}

export interface SelfOrderSmsReceiptPlan {
  readonly orderId: bigint;
  readonly orderName: string;
  /** The recipient mobile number passed to action_sent_message_on_sms. */
  readonly mobile: string;
  /** The sms.template to render for the confirmation. */
  readonly templateId: bigint;
}

/** True for the sources that trigger the SMS receipt (mobile and kiosk). */
export function isSelfOrderSource(source: string | null): source is SelfOrderSource {
  return source === 'mobile' || source === 'kiosk';
}

/**
 * Decides whether action_pos_order_paid sends an SMS receipt.
 * Source: pos_order.py:14-21. The send runs only for a mobile/kiosk order
 * that has a customer mobile number and a preset SMS receipt template. The
 * super() call, action_sent_message_on_sms (pos_sms), the UserError-only
 * catch and the warning log are the caller's.
 */
export function planSelfOrderSmsReceipt(
  order: SelfOrderSmsOrder,
): SelfOrderSmsReceiptPlan | null {
  if (!isSelfOrderSource(order.source)) return null;
  if (!order.mobile) return null;
  if (order.smsReceiptTemplateId === null) return null;
  return {
    orderId: order.id,
    orderName: order.name,
    mobile: order.mobile,
    templateId: order.smsReceiptTemplateId,
  };
}

/**
 * Formats the warning logged when the SMS receipt send raises UserError.
 * Source: pos_order.py:20-21. Odoo catches UserError only and swallows it so
 * the paid flow is not blocked; other exceptions propagate. The logger and
 * the exception type check are the caller's concern.
 */
export function formatSelfOrderSmsReceiptWarning(orderName: string, errorMessage: string): string {
  return `Error while sending sms receipt for self order ${orderName} : ${errorMessage}`;
}

/**
 * pos.preset._load_pos_self_data_fields (pos_preset.py:17-19): appends the
 * SMS receipt template field to the fields the self-order frontend loads.
 * The super() field list is the caller's input.
 */
export function extendPosSelfDataFields(fields: readonly string[]): string[] {
  return [...fields, SMS_RECEIPT_TEMPLATE_FIELD];
}
