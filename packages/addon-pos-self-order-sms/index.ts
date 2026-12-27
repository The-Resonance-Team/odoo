// Public entry point: pure ports of Odoo 20 pos_self_order_sms. Implementation
// lives in lib/ and is private (packages/README.md). The ORM super call,
// action_sent_message_on_sms (pos_sms), the UserError catch/logging, preset
// seed data, views and the frontend asset are not ported;
// docs/diff/pos-self-order-sms.md maps every method to ported or out of scope.

export type {
  SelfOrderSmsOrder,
  SelfOrderSmsReceiptPlan,
  SelfOrderSource,
} from './lib/self-order-sms';

export {
  extendPosSelfDataFields,
  formatSelfOrderSmsReceiptWarning,
  isSelfOrderSource,
  planSelfOrderSmsReceipt,
  SELF_ORDER_SMS_SOURCES,
  SMS_RECEIPT_TEMPLATE_FIELD,
  SMS_RECEIPT_TEMPLATE_MODEL,
} from './lib/self-order-sms';
