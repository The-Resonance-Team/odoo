// Public entry point: pure ports of Odoo 20 website_mass_mailing_sms.
// Implementation lives in lib/ and is private (packages/README.md). The
// controllers' request/env/session plumbing, QWeb templates, builder assets,
// data writes, i18n and ORM/DML are not ported; docs/diff/website_mass_mailing_sms.md
// maps every Odoo item to ported, gap or out of scope.

export type { SubscriptionValueContext } from './lib/subscription';

export { resolveSubscriptionFieldName, resolveSubscriptionValue } from './lib/subscription';

export { MAILING_CONTACT_FORMBUILDER_WHITELIST } from './lib/formbuilder';
