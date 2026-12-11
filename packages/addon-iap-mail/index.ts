// Public entry point: pure ports of the Odoo 20 iap_mail iap.account
// extension. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, bus delivery, chatter tracking, views,
// data and static assets are not ported; docs/diff/iap-mail.md maps every
// method to ported, out of scope or unknown.

export type { NoCreditNotificationParams, StatusNotificationParams } from './lib/iap-account';
export {
  buildErrorNotification,
  buildNoCreditNotification,
  buildStatusNotification,
  buildSuccessNotification,
} from './lib/iap-account';
