// Public entry point: pure ports of the Odoo 20 crm_iap_mine addon (lead
// mining request, mined lead values, industry/role/seniority display names
// and the crm.lead extension). Implementation lives in lib/ and is private
// (packages/README.md). ORM models, searches, RPC, mail, sequences, views,
// data and assets are not ported; docs/diff/crm_iap_mine.md maps every method
// to ported, out of scope, gap or unknown.

export { isHtmlEmpty, pythonTitle, textwrapShorten, unescapeHtml } from './lib/text';

export type {
  CompanyData,
  CountryRef,
  LeadVals,
  LeadValsInput,
  Many2ManySetCommand,
  StateRef,
} from './lib/lead-values';
export { findStateId, leadValsFromResponse } from './lib/lead-values';

export type { CreatorRecord, NoCreditEmailValues, UserEmail } from './lib/notifications';
export {
  buildNoCreditEmailValues,
  collectCreatorEmails,
  shouldNotifyNoCredit,
} from './lib/notifications';

export type {
  LeadCount,
  LeadCountSource,
  LeadMiningErrorType,
  LeadMiningLeadType,
  LeadMiningState,
  MiningCountry,
  MiningState,
  MiningTeamInput,
  StateSelection,
} from './lib/lead-mining';
export {
  availableStateIds,
  computeLeadCounts,
  computeLeadCreditsMessage,
  computeMiningTeamId,
  CREDIT_PER_COMPANY,
  CREDIT_PER_CONTACT,
  DEFAULT_ENDPOINT,
  defaultCountryIds,
  defaultLeadType,
  EMPTY_LIST_HELP,
  getEmptyListHelp,
  LEAD_MINING_DEFAULTS,
  LEAD_MINING_ERROR_TYPE_SELECTION,
  LEAD_MINING_LEAD_TYPE_SELECTION,
  LEAD_MINING_STATE_SELECTION,
  MAX_LEAD,
  onchangeAvailableStateIds,
  onchangeCompanySizeMax,
  onchangeCompanySizeMin,
  onchangeCountryIds,
  onchangeLeadNumber,
  STATES_FILTER_COUNTRIES_WHITELIST,
  teamDomainForLeadType,
} from './lib/lead-mining';

export type {
  IapMiningPayload,
  MiningCompanyResponse,
  MiningResponseOutcome,
  PayloadCountry,
  PayloadCountryState,
  PayloadIndustry,
  PrepareIapPayloadInput,
} from './lib/mining-service';
export {
  classifyMiningResponse,
  iapContactMiningEndpoint,
  prepareIapPayload,
} from './lib/mining-service';

export type {
  DraftReset,
  EnrichmentCountry,
  EnrichmentTemplateValues,
  MiningDomainLeaf,
  MiningLeadContext,
  MiningLeadVals,
  ReopenModalAction,
  SubmitOutcome,
  SubmitOutcomeInput,
} from './lib/mining-actions';
export {
  buildReopenModalAction,
  computeSubmitOutcome,
  enrichmentTemplateValues,
  miningActionDomain,
  miningLeadVals,
  resetToDraft,
} from './lib/mining-actions';

export type { IndustryDisplayNameInput } from './lib/lead-taxonomy';
export {
  computeIndustryDisplayName,
  computeRoleDisplayName,
  computeSeniorityDisplayName,
  INDUSTRY_DIVISION_NAME_UNIQUE_MESSAGE,
  INDUSTRY_NAME_UNIQUE_MESSAGE,
  ROLE_NAME_UNIQUE_MESSAGE,
  SENIORITY_NAME_UNIQUE_MESSAGE,
  uniqueNameViolation,
} from './lib/lead-taxonomy';

export type { GenerateLeadsAction } from './lib/crm-lead';
export { actionGenerateLeads, LEAD_MINING_REQUEST_FIELD, mergeGetFields } from './lib/crm-lead';
