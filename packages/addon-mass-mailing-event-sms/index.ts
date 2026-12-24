// Public entry point: pure ports of Odoo 20 mass_mailing_event_sms.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/mass_mailing_event_sms.md maps every method. The env.ref lookup,
// the super() calls, views, data, i18n and ORM/DML are not ported.

export type { MailingAction } from './lib/mixed-mailing-view';

export {
  MIXED_MAILING_VIEW_XML_ID,
  applyMixedMailingView,
  applyMixedView,
  planInviteContactsAction,
  planMassMailingAttendeesAction,
  planMixedMailingViewAction,
  setMixedMailingView,
  withMixedMailingView,
  withMixedView,
} from './lib/mixed-mailing-view';
