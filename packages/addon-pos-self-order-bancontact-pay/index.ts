// Public entry point: pure ports of the Odoo 20 pos_self_order_bancontact_pay
// bridge between POS self-order (kiosk) and Bancontact Pay. Implementation
// lives in lib/ and is private (packages/README.md). ORM wiring, HTTP
// controllers, websocket transport, the OWL frontend and assets are not
// ported; docs/diff/pos_self_order_bancontact_pay.md maps every method to
// ported, gap or out of scope.

export type {
  BancontactUsage,
  KioskBancontactNotification,
  KioskBancontactPaymentPayload,
  KioskPaymentRequest,
  KioskPaymentRequestResult,
  PaymentMethodRef,
  PosConfigRef,
  SelfOrderingMode,
} from './lib/kiosk';

export {
  BANCONTACT_KIOSK_NOTIFICATION,
  BANCONTACT_PROVIDER,
  buildKioskBancontactPaymentRequest,
  findUnsupportedKioskStickerMethod,
  getBancontactErrorMessage,
  isBancontactSticker,
  isKioskStickerUnsupported,
  planKioskWebhookNotification,
} from './lib/kiosk';
