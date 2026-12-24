// Pure ports of crm.iap.lead.mining.request values, computes and onchanges.
// Source: odoo-old/addons/crm_iap_mine/models/crm_iap_lead_mining_request.py
// (pinned 67611077d3ee). Searches, sequence lookup and writes stay in the
// caller; these functions decide pure values.

import { computeTeamId } from '@odoo/addon-crm';

import { isHtmlEmpty } from './text';

export const DEFAULT_ENDPOINT = 'https://iap-services.odoo.com';
export const MAX_LEAD = 200;
export const CREDIT_PER_COMPANY = 1;
export const CREDIT_PER_CONTACT = 1;

/** `state` selection (:35). */
export const LEAD_MINING_STATE_SELECTION = [
  ['draft', 'Draft'],
  ['error', 'Error'],
  ['done', 'Done'],
] as const;
export type LeadMiningState = (typeof LEAD_MINING_STATE_SELECTION)[number][0];

/** `error_type` selection (:39-42). */
export const LEAD_MINING_ERROR_TYPE_SELECTION = [
  ['credits', 'Insufficient Credits'],
  ['no_result', 'No Result'],
] as const;
export type LeadMiningErrorType = (typeof LEAD_MINING_ERROR_TYPE_SELECTION)[number][0];

/** `lead_type` selection (:46). */
export const LEAD_MINING_LEAD_TYPE_SELECTION = [
  ['lead', 'Leads'],
  ['opportunity', 'Opportunities'],
] as const;
export type LeadMiningLeadType = (typeof LEAD_MINING_LEAD_TYPE_SELECTION)[number][0];

/** Field defaults from the model definition (:34-59). */
export const LEAD_MINING_DEFAULTS = {
  requestName: 'New',
  state: 'draft',
  leadNumber: 3,
  filterOnSize: false,
  companySizeMin: 1,
  companySizeMax: 100,
} as const;

/** `_default_lead_type` (:25-29): lead when the user has the use-lead group. */
export function defaultLeadType(hasGroupUseLead: boolean): LeadMiningLeadType {
  return hasGroupUseLead ? 'lead' : 'opportunity';
}

/** `_default_country_ids` (:31-32): the company country, empty when unset. */
export function defaultCountryIds(companyCountryId: bigint | null): readonly bigint[] {
  return companyCountryId === null ? [] : [companyCountryId];
}

/**
 * `_compute_tooltip` (:68-76): `CREDIT_PER_COMPANY * lead_number` credits to
 * find `lead_number` companies. `%d` truncates, as Python does.
 */
export function computeLeadCreditsMessage(leadNumber: number): string {
  const companyCount = Math.trunc(leadNumber);
  const creditCount = Math.trunc(CREDIT_PER_COMPANY * leadNumber);
  return `${creditCount} credits will be consumed to find ${companyCount} companies.`;
}

export interface LeadCountSource {
  readonly leadMiningRequestId: bigint | null;
}

export interface LeadCount {
  readonly requestId: bigint;
  readonly count: number;
}

/**
 * `_compute_lead_count` (:78-87): a read_group count per request, with 0 for
 * requests that have no lead. Requests are ids, so they are unique.
 */
export function computeLeadCounts(
  requestIds: readonly bigint[],
  leads: readonly LeadCountSource[],
): readonly LeadCount[] {
  const requested = new Set(requestIds);
  const counts = new Map<bigint, number>(requestIds.map((requestId) => [requestId, 0]));
  for (const lead of leads) {
    if (lead.leadMiningRequestId !== null && requested.has(lead.leadMiningRequestId)) {
      counts.set(lead.leadMiningRequestId, (counts.get(lead.leadMiningRequestId) ?? 0) + 1);
    }
  }
  return requestIds.map((requestId) => ({ requestId, count: counts.get(requestId) ?? 0 }));
}

export interface MiningTeamInput {
  readonly userId: bigint | null;
  readonly teamId: bigint | null;
  readonly teamMemberIds: readonly bigint[];
  readonly teamLeaderId: bigint | null;
  /** `crm.team._get_default_team_id(user_id=..., domain=...)`, resolved by the caller. */
  readonly defaultTeamId: bigint | null;
}

/**
 * `_compute_team_id` (:89-102): no user keeps the team, a member or the leader
 * of the current team keeps it, otherwise the default team is assigned. The
 * keep-or-replace decision is the same as crm.lead's, ported in addon-crm as
 * `computeTeamId`.
 */
export function computeMiningTeamId(input: MiningTeamInput): bigint | null {
  return computeTeamId(input);
}

/** The team search domain `_compute_team_id` picks by lead type (:98). */
export function teamDomainForLeadType(
  leadType: LeadMiningLeadType,
): readonly (readonly [string, string, boolean])[] {
  return leadType === 'lead' ? [['use_leads', '=', true]] : [['use_opportunities', '=', true]];
}

/** `iap_tools._STATES_FILTER_COUNTRIES_WHITELIST` (addons/iap/tools/iap_tools.py:53). */
export const STATES_FILTER_COUNTRIES_WHITELIST: ReadonlySet<string> = new Set([
  'AR',
  'AU',
  'BR',
  'CA',
  'IN',
  'MY',
  'MX',
  'NZ',
  'AE',
  'US',
]);

export interface MiningCountry {
  readonly id: bigint;
  readonly code: string;
}

export interface MiningState {
  readonly id: bigint;
  readonly countryId: bigint;
}

/**
 * `_compute_available_state_ids` (:104-126): states are offered only for the
 * whitelisted countries, because reveal lacks state data for many others.
 */
export function availableStateIds(
  countryIds: readonly bigint[],
  countries: readonly MiningCountry[],
  states: readonly MiningState[],
): readonly bigint[] {
  const countriesById = new Map(countries.map((country) => [country.id, country]));
  const allowedCountryIds = new Set<bigint>();
  for (const countryId of countryIds) {
    const country = countriesById.get(countryId);
    if (country && STATES_FILTER_COUNTRIES_WHITELIST.has(country.code)) {
      allowedCountryIds.add(country.id);
    }
  }
  return states.filter((state) => allowedCountryIds.has(state.countryId)).map((state) => state.id);
}

export interface StateSelection {
  readonly id: bigint;
  /** `state._origin.id`; null for a new record. */
  readonly originId?: bigint | null;
}

/**
 * `_onchange_available_state_ids` (:128-132): selected states whose origin
 * (or own id) is no longer available are removed.
 */
export function onchangeAvailableStateIds(
  stateIds: readonly StateSelection[],
  availableIds: readonly bigint[],
): readonly bigint[] {
  const available = new Set(availableIds);
  return stateIds
    .filter((state) => available.has(state.originId ?? state.id))
    .map((state) => state.id);
}

/** `_onchange_lead_number` (:134-139): clamp to 1..MAX_LEAD. */
export function onchangeLeadNumber(leadNumber: number): number {
  if (leadNumber <= 0) {
    return 1;
  }
  if (leadNumber > MAX_LEAD) {
    return MAX_LEAD;
  }
  return leadNumber;
}

/** `_onchange_country_ids` (:141-143): changing countries clears states. */
export function onchangeCountryIds(): readonly bigint[] {
  return [];
}

/** `_onchange_company_size_min` (:145-150): at least 1 and at most the max. */
export function onchangeCompanySizeMin(companySizeMin: number, companySizeMax: number): number {
  if (companySizeMin <= 0) {
    return 1;
  }
  if (companySizeMin > companySizeMax) {
    return companySizeMax;
  }
  return companySizeMin;
}

/** `_onchange_company_size_max` (:152-155): never below the min. */
export function onchangeCompanySizeMax(companySizeMax: number, companySizeMin: number): number {
  return companySizeMax < companySizeMin ? companySizeMin : companySizeMax;
}

export const EMPTY_LIST_HELP =
  '<p class="o_view_nocontent_smiling_face">Create a Lead Mining Request</p>' +
  '<p class="oe_view_nocontent_alias">Generate new leads based on their country, industry, size, etc.</p>';

/**
 * `get_empty_list_help` (:157-165): the action help when it has content,
 * otherwise the lead mining title and subtitle. The base hook returns the
 * help unchanged, so this returns the HTML itself.
 */
export function getEmptyListHelp(helpMessage: string | null | undefined): string {
  if (helpMessage && !isHtmlEmpty(helpMessage)) {
    return helpMessage;
  }
  return EMPTY_LIST_HELP;
}
