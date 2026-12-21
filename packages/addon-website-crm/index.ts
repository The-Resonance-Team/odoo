// Public entry point: pure ports of Odoo 20 website_crm behavior (Contact
// Form): crm.lead website form values, visitor page views and the visitor
// merge field, the website default-team domain, the crm.lead confidence order,
// and website.visitor lead count, contact fallback, inactivity domain and
// message composer decisions. Implementation lives in lib/ and is private
// (packages/README.md). The controllers, ORM writes, mail/chatter and the
// cron are not ported; docs/diff/website-crm.md maps every method.

export type { CrmTeamDomainCondition, CrmTeamDomainField } from './lib/website';
export { computeCrmDefaultTeamDomain } from './lib/website';

export type {
  FormValue,
  WebsiteFormInputFilterInput,
  WebsiteFormInputFilterResult,
} from './lib/lead-form';
export { filterWebsiteFormInputValues } from './lib/lead-form';

export type { ConfidenceLead, LeadType } from './lib/lead-sort';
export { compareLeadsByConfidence, sortLeadsByConfidence } from './lib/lead-sort';

export type {
  LeadPageViewCount,
  VisitorPageViewsAction,
  VisitorPageViewsActionInput,
  VisitorPageViewsDomainCondition,
} from './lib/page-views';
export { computeVisitorPageCount, planVisitorPageViewsAction } from './lib/page-views';

export type {
  LeadLinkCommand,
  LeadMergeVisitorField,
  VisitorIdsSetCommand,
  VisitorMergeLeadLinks,
} from './lib/merge';
export { planVisitorIdsMergeField, planVisitorMergeLeadLinks } from './lib/merge';

export type {
  LeadMessageComposerContext,
  MessageComposerCheckInput,
  MessageComposerCheckPlan,
  MessageComposerContextInput,
  MessageComposerLead,
  VisitorContactInput,
  VisitorContactLead,
  VisitorContactValues,
} from './lib/visitor-contact';
export {
  computeEmailPhone,
  planMessageComposerCheck,
  prepareMessageComposerContext,
} from './lib/visitor-contact';

export type {
  VisitorDomain,
  VisitorDomainCondition,
  VisitorDomainGroup,
} from './lib/visitor-merge';
export { computeInactiveVisitorsDomain, computeLeadCount } from './lib/visitor-merge';
