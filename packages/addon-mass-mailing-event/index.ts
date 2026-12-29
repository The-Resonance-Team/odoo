// Public entry point: pure ports of Odoo 20 mass_mailing_event behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/mass_mailing_event.md maps every method.

export type {
  InviteContactsAction,
  InviteContactsContext,
  MassMailingAttendeesAction,
  MassMailingAttendeesContext,
} from './lib/actions';

export {
  buildAttendeesMailingDomain,
  buildInviteContactsContext,
  buildMassMailingAttendeesContext,
  planInviteContactsAction,
  planMassMailingAttendeesAction,
} from './lib/actions';

export { MAILING_ENABLED, getDefaultMailingDomain } from './lib/default-domain';

export { parsePythonLiteral } from './lib/python-literal';
