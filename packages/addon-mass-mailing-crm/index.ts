// Public entry point: pure ports of Odoo 20 mass_mailing_crm behavior
// (crm.lead mailing flag, mailing.mailing lead computes/actions/statistics,
// utm.campaign selection, and the lead-generation dropdown patch). Implementation
// lives in lib/ and is private (packages/README.md). ORM wiring, views, assets
// and DML are not ported; docs/diff/mass_mailing_crm.md maps every method.

export { CRM_LEAD_MAILING_ENABLED } from './lib/crm-lead';

export { computeUseLeads } from './lib/use-leads';

export type {
  MailingTemplateWithLeadsAction,
  MailingTemplateWithLeadsInput,
} from './lib/mailing-template';
export { buildMailingTemplateWithLeadsAction } from './lib/mailing-template';

export type { RedirectToLeadsAction, RedirectToLeadsInput } from './lib/redirect';
export { buildRedirectToLeadsAndOpportunitiesAction } from './lib/redirect';

export type {
  PrepareStatisticsInput,
  StatisticsEmailValues,
  StatisticsKpi,
} from './lib/statistics';
export { prepareStatisticsEmailValues } from './lib/statistics';

export {
  buildUtmReference,
  buildUtmReferences,
  computeCrmLeadCount,
  computeCrmLeadCounts,
} from './lib/crm-lead-count';

export { formatDecimalizedNumber } from './lib/format';

export {
  CRM_LEAD_COUNT_SELECTION,
  CRM_LEAD_COUNT_WINNER_VALUE,
} from './lib/utm';

export {
  MASS_MAILING_MODEL,
  MASS_MAILING_MODULE_XML_ID,
  MODULE_STATUS_INSTALLED,
  buildMailTemplateContext,
  findMailingElement,
  getMailingElementPatch,
} from './lib/lead-generation';
