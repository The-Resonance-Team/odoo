// Public entry point: pure ports of Odoo 20 pos_safaricom behavior for
// Safaricom M-Pesa POS payments (endpoint selection, phone/password helpers,
// STK Push payload/response handling, C2B URL registration/confirmation
// extraction, QR code payloads, receipt mapping, and frontend validation
// decisions). Implementation lives in lib/ and is private (packages/README.md).
//
// ORM models, HTTP controllers, cryptographic signing, POS RPC/UI wiring and
// the Owl components are out of scope; docs/diff/pos_safaricom.md maps every
// Odoo method/asset to ported, gap or out of scope.

export type {
  C2bConfirmation,
  C2bRegisterInput,
  C2bRegisterPayload,
  LipaNaMpesaTransactionValues,
  QrCodeInput,
  QrCodePayload,
  ReceiptPayment,
  SafaricomEndpoints,
  SafaricomIdentifierType,
  SafaricomPaymentType,
  StkCallback,
  StkCallbackItem,
  StkNotification,
  StkPushInput,
  StkPushPayload,
} from './lib/types';

export {
  buildC2bRegisterPayload,
  buildQrCodePayload,
  buildSafaricomPassword,
  buildStkPushPayload,
  extractC2bTransaction,
  formatSafaricomPhone,
  getBusinessShortcode,
  getSafaricomEndpoints,
  getTillNumberFromShortCode,
  isStkPushAccepted,
  parseStkCallback,
  selectC2bShortCode,
  selectPartyB,
  shouldCreateC2bTransaction,
} from './lib/payment-method';

export { addSafaricomTransactionIds } from './lib/receipt';

export type { PaymentLineLike } from './lib/frontend';
export {
  buildLipaNaMpesaQrRef,
  resolveMpesaAccountReference,
  resolveMpesaTransactionDesc,
  validateSafaricomPaymentLine,
} from './lib/frontend';
