// Public entry point: pure helpers for Odoo 20's mass_mailing_slides bridge.
// Implementation lives in lib/ and is private (packages/README.md).

export type {
  MassMailAttendeesAction,
  MassMailAttendeesActionContext,
  MassMailAttendeesActionInput,
  MailingDomainLeaf,
} from './lib/mass-mailing-slides';
export {
  MASS_MAILING_ACTION_MODEL,
  MASS_MAILING_ACTION_NAME,
  MASS_MAILING_ACTION_TARGET,
  MASS_MAILING_ACTION_TYPE,
  MASS_MAILING_ACTION_VIEW_MODE,
  RES_PARTNER_MODEL_XMLID,
  buildMassMailAttendeesAction,
  buildMassMailAttendeesDomain,
  canContactAttendees,
  formatMassMailAttendeesDomain,
} from './lib/mass-mailing-slides';
