// Public entry point: pure ports of Odoo 20 mass_mailing_sale_sms.
// Implementation lives in lib/ and is private (packages/README.md). ORM wiring,
// views, data, i18n and controllers are not ported; docs/diff/mass_mailing_sale_sms.md
// maps every method to ported, gap or out of scope.

export type { SelectionOption } from './lib/utm-campaign';
export { AB_TESTING_SMS_WINNER_SELECTION_SALE_ADDITIONS } from './lib/utm-campaign';
