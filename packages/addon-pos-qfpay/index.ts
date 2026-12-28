// Public entry point: pure ports of Odoo 20 pos_qfpay behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: QFPay terminal provider selection, POS-loaded fields, HKD currency
// constraint, trade-number format/parse, request signing (payload formatting,
// MD5 digest, AES-128-CBC encryption) and webhook notification signature
// verification/dispatch payload. ORM models, HTTP controllers, the OWL
// frontend, neutralize SQL and the tour test are out of scope; the ledger at
// docs/diff/pos_qfpay.md maps every method.

export type { QfpayPaymentType, QfpayTradeRef, QfpayWebhookData } from './lib/qfpay';
export {
  QFPAY_PROVIDER,
  QFPAY_PAYMENT_TYPES,
  QFPAY_POS_DATA_FIELDS,
  QFPAY_AES_IV,
  QFPAY_NOTIFY_ACTION,
  QFPAY_CURRENCY,
  TERMINAL_PROVIDER_QFPAY,
  addQfpayTerminalProvider,
  computeQfpayPosDataFields,
  checkQfpayHkdCurrency,
  formatQfpayTradeNo,
  parseQfpayTradeNo,
  formatQfpaySignPayload,
  computeQfpayDigest,
  encryptQfpayPayload,
  buildQfpaySignedRequest,
  verifyQfpayNotificationSignature,
  buildQfpayWebhookNotification,
} from './lib/qfpay';
