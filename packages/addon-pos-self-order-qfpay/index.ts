// Public entry point: pure decisions for the Odoo 20 pos_self_order_qfpay
// bridge (QFPay webhook handling for kiosk self-order). Implementation lives in
// lib/ and is private (packages/README.md). ORM writes, HTTP controllers, bus
// notifications and frontend assets are not ported; docs/diff/pos_self_order_qfpay.md
// records the parity mapping and unknowns.

export type {
  QfpayPaymentValues,
  QfpayWebhookDecision,
  QfpayWebhookInput,
  QfpayWebhookOrder,
} from './lib/qfpay-webhook';

export {
  buildQfpayPaymentValues,
  decideQfpayWebhook,
  isKioskSelfOrderingMode,
} from './lib/qfpay-webhook';
