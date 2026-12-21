// Public entry point: pure ports of Odoo 20 website_event_crm behavior (the
// event.registration lead description answers, description fields and visitor
// propagation). Implementation lives in lib/ and is private
// (packages/README.md). Views, demo data, mail and ORM/DML are not ported;
// docs/diff/website-event-crm.md maps every method.

export type {
  LeadValuesWithVisitor,
  LeadVisitor,
  RegistrationAnswer,
} from './lib/event-registration';
export {
  extendLeadDescriptionFields,
  extendLeadDescriptionRegistration,
  extendLeadValues,
  REGISTRATION_ANSWER_FIELDS,
} from './lib/event-registration';
