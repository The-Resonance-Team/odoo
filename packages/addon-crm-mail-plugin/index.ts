// Public entry point: pure ports of Odoo 20 crm_mail_plugin behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// searches, access checks, the controllers, the mail_plugin base values,
// formatLang, translations, html2plaintext, image_data_uri and attachment
// storage are not ported; docs/diff/crm_mail_plugin.md maps every method to
// ported, gap or out of scope.

export { CRM_LEAD_MODEL, CRM_MAIL_PLUGIN_MODULE } from './lib/models';

export type {
  CrmLeadDomain,
  CrmLeadDomainCondition,
  CrmLeadDomainField,
  CrmLeadDomainGroup,
  CrmLeadDomainOperator,
} from './lib/domain';
export { domainCondition, isTrueDomain, orDomains } from './lib/domain';

export type {
  FallbackSearchPlan,
  LeadSearchPlan,
  LeadSearchResult,
  SearchRecordsPlan,
} from './lib/search';
export {
  buildLeadNameSearchDomain,
  formatLeadSearchResult,
  LEAD_SEARCH_LIMIT,
  LEAD_SEARCH_ORDER,
  planSearchRecords,
} from './lib/search';

export type {
  ContactLeadDomainInput,
  ContactLeadValues,
  ContactLeadValuesInput,
} from './lib/contact';
export { buildContactLeadDomain, computeContactLeadValues } from './lib/contact';

export { appendCrmLeadAccess, appendCrmMailPluginTranslations } from './lib/whitelists';

export type {
  LeadAttachmentInput,
  LeadAttachmentValues,
  LeadCreatePartnerInput,
  LeadCreatePartnerPlan,
  LeadCreateResponseInput,
  LeadCreateResponseValues,
  LeadCreateValues,
  LeadCreateValuesInput,
} from './lib/lead-create';
export {
  computeLeadAttachmentValues,
  computeLeadCreateResponse,
  computeLeadCreateValues,
  planLeadCreatePartner,
} from './lib/lead-create';

export type { LeadFormatInput, LeadFormatValues, LeadRevenuesInput } from './lib/lead-format';
export {
  computeRevenuesDescription,
  computeUsesRecurringRevenue,
  formatLead,
} from './lib/lead-format';
