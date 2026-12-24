// Public entry point: pure ports of Odoo 20 mass_mailing_crm_sms. Implementation
// lives in lib/ and is private (packages/README.md). ORM wiring, views, i18n and
// controllers are not ported; docs/diff/mass_mailing_crm_sms.md maps every
// method/field to ported or out of scope.

export type { SmsWinnerSelection } from './lib/utm-campaign';

export {
  AB_TESTING_SMS_WINNER_CRM_LEAD_COUNT,
  extendAbTestingSmsWinnerSelection,
} from './lib/utm-campaign';
