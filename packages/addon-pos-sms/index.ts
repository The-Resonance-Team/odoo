// Public entry point: pure ports of Odoo 20 pos_sms. Implementation lives in
// lib/ and is private (packages/README.md). The ORM (ensure_one, env/context,
// create, write, send), the POS frontend/assets/tours, the settings view,
// QWeb template rendering and i18n are not ported; docs/diff/pos_sms.md maps
// every method to ported, gap or out of scope.

export type {
  PosConfigSmsFlag,
  PosConfigSmsSettings,
  PosSmsComposerContext,
  PosSmsComposerValues,
  PosSmsReceiptPlan,
  SendPosSmsReceiptInput,
} from './lib/pos-sms';

export {
  getSmsReceiptTemplateId,
  planDisablePosSmsOnUninstall,
  planSendPosSmsReceipt,
  POS_MAIN_CONFIG_XMLID,
  POS_ORDER_MODEL,
  POS_SMS_RECEIPT_TEMPLATE,
  POS_SMS_RECEIPT_TEMPLATE_XMLID,
} from './lib/pos-sms';
