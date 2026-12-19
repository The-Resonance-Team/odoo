// Public entry point: pure ports of the Odoo 20 crm_iap_enrich behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// writes, searches, IAP network calls, cron scheduling, chatter, mail
// templates and the merge framework are not ported;
// docs/diff/crm-iap-enrich.md maps every method to ported, gap or out of scope.

export type { ShowEnrichButtonInput } from './lib/enrich-button';
export { computeShowEnrichButton } from './lib/enrich-button';

export type { EnrichDomain, EnrichDomainLeaf } from './lib/enrich-cron';
export {
  ENRICH_BATCH_SIZE,
  ENRICH_CRON_INTERVAL_NUMBER,
  ENRICH_CRON_INTERVAL_TYPE,
  ENRICH_HOURS_DELAY,
  ENRICH_LOCK_RESCHEDULE_MINUTES,
  buildEnrichLeadsDomain,
  computeEnrichCutoff,
} from './lib/enrich-cron';

export type {
  EnrichFailureKind,
  EnrichFailurePlan,
  EnrichNotification,
} from './lib/enrich-failure';
export {
  ENRICH_ERROR_MESSAGE,
  ENRICH_SUCCESS_MESSAGE,
  NO_CREDIT_TITLE,
  REVEAL_SERVICE_NAME,
  planEnrichFailure,
  planEnrichSuccess,
  shouldSendEnrichNotification,
} from './lib/enrich-failure';

export type { MergeIapEnrichLead } from './lib/enrich-merge';
export { computeMergeIapEnrichDone } from './lib/enrich-merge';

export type {
  LeadEnrichAction,
  LeadEnrichBatchPlan,
  LeadEnrichCandidate,
  LeadEnrichDoneEntry,
  LeadEnrichPlanEntry,
  LeadEnrichRecord,
  LeadEnrichTemplate,
} from './lib/enrich-process';
export { classifyLeadEnrichment, planLeadEnrichment } from './lib/enrich-process';

export type {
  EnrichCompanyData,
  EnrichLeadLookups,
  EnrichLeadPlan,
  EnrichLeadRecord,
  EnrichLeadValues,
  EnrichResponseEntry,
} from './lib/enrich-response';
export {
  ENRICH_FLAVOR_TEXT,
  buildEnrichTemplateValues,
  computeEnrichLeadPlan,
  planEnrichResponses,
} from './lib/enrich-response';

export type { LeadEnrichAuto } from './lib/enrich-settings';
export {
  DEFAULT_ENRICH_MODE,
  ENRICH_SETTING_PARAM,
  computeCronActiveUpdate,
  computeEnrichMode,
  computeLeadEnrichAuto,
  shouldTriggerEnrichCron,
} from './lib/enrich-settings';

export { MAIL_PROVIDERS, isGenericMailProvider } from './lib/mail-providers';
