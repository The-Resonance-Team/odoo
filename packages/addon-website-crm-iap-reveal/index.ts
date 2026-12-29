// Public entry point: pure ports of the Odoo 20 website_crm_iap_reveal
// addon (lead generation from website visits). Implementation lives in lib/
// and is private (packages/README.md). ORM models, IAP HTTP, cron scheduling,
// SQL/DB writes, GeoIP/request handling, mail/chatter, and view/form assets
// are not ported; docs/diff/website_crm_iap_reveal.md maps every method to
// ported, out of scope, gap or unknown.

export type { RevealMergeField } from './lib/lead';
export { REVEAL_MERGE_FIELDS, mergeGetFields } from './lib/lead';

export type { WebsiteFormRevealInput } from './lib/controller';
export { computeRevealIpFormPatch } from './lib/controller';

export type { RevealViewCreatePlan, RevealViewRecord, RevealViewState } from './lib/view';
export {
  DEFAULT_REVEAL_VIEW_WEEKS_VALID,
  computeRevealViewCleanupCutoff,
  planRevealViewCreate,
} from './lib/view';

export type {
  ActiveRevealRule,
  ActiveRevealRules,
  ContactFilterType,
  LeadFor,
  LeadType,
  Priority,
  RevealIapPayload,
  RevealRulePayload,
  RevealRulePayloadSource,
  RevealRuleRecord,
  RevealRuleSource,
} from './lib/rule';
export {
  DEFAULT_ENDPOINT,
  DEFAULT_REVEAL_BATCH_LIMIT,
  DEFAULT_REVEAL_MONTH_VALID,
  REVEAL_ALREADY_NOTIFIED_PARAM,
  REVEAL_ENDPOINT_PATH,
  REVEAL_IP_PARAM,
  REVEAL_LEAD_MONTH_VALID_PARAM,
  REVEAL_VIEW_WEEKS_VALID_PARAM,
  buildActiveRevealRules,
  buildRevealRulePayload,
  isRevealRegexValid,
  matchRevealRules,
  normalizeRevealRegex,
  prepareIapPayload,
} from './lib/rule';

export {
  buildRevealLeadVals,
  classifyRevealServiceResult,
  computeRevealLeadMonthCutoff,
  decideRevealLeadCreate,
} from './lib/rule.leads';

export type {
  RevealLeadCreateDecision,
  RevealLeadValues,
  RevealResponse,
  RevealServiceOutcome,
} from './lib/rule.leads';
