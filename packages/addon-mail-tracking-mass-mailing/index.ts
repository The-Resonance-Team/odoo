// Public entry point: pure ports of Odoo 20 mail_tracking_mass_mailing.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, storage, views, mail sending and the mail_tracking/mass_mailing
// dependencies are not ported; docs/diff/mail_tracking_mass_mailing.md maps
// every method to ported, gap or out of scope.

export {
  SOURCE_MAILING_FIELD,
  SOURCE_MAILING_GROUP_FILTER,
  SOURCE_MAILING_TARGET_MODEL,
  addSourceMailingToLogValidParameters,
  addSourceMailingToMessageCreateValidFieldNames,
  isSourceMailingField,
  propagateSourceMailingId,
} from './lib/source-mailing';
