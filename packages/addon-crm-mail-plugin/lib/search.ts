// Pure port of crm_mail_plugin's mail plugin search override.
// Source: odoo-old/addons/crm_mail_plugin/controllers/mail_plugin.py
//   _search_records          :17-22
//   _search_and_format_leads :24-41
// The ORM search/search_count stay in the caller; this module decides the
// domain, order and limit and assembles the already-fetched result.

import { domainCondition, orDomains, type CrmLeadDomain } from './domain';
import { formatLead, type LeadFormatInput, type LeadFormatValues } from './lead-format';
import { CRM_LEAD_MODEL } from './models';

/** `order='probability ASC, priority ASC, create_date DESC'` (:38). */
export const LEAD_SEARCH_ORDER = 'probability ASC, priority ASC, create_date DESC';

/** Default `limit` of `_search_records` and `_search_and_format_leads` (:17, :24). */
export const LEAD_SEARCH_LIMIT = 30;

/** `Domain.OR([('name', 'ilike', term)] for term in terms)` (:19). */
export function buildLeadNameSearchDomain(terms: readonly string[]): CrmLeadDomain {
  return orDomains(terms.map((term) => domainCondition('name', 'ilike', term)));
}

export interface LeadSearchPlan {
  readonly kind: 'crm-lead';
  readonly domain: CrmLeadDomain;
  readonly order: typeof LEAD_SEARCH_ORDER;
  readonly limit: number;
}

export interface FallbackSearchPlan {
  readonly kind: 'fallback';
  readonly model: string;
  readonly terms: readonly string[];
  readonly limit: number;
}

export type SearchRecordsPlan = LeadSearchPlan | FallbackSearchPlan;

/**
 * `_search_records` (:17-22): a crm.lead search uses the name domain and the
 * lead order; any other model falls back to the parent controller. The parent
 * already dropped terms shorter than three characters before this call.
 */
export function planSearchRecords(
  model: string,
  terms: readonly string[],
  limit: number = LEAD_SEARCH_LIMIT,
): SearchRecordsPlan {
  if (model === CRM_LEAD_MODEL) {
    return {
      kind: 'crm-lead',
      domain: buildLeadNameSearchDomain(terms),
      order: LEAD_SEARCH_ORDER,
      limit,
    };
  }
  return { kind: 'fallback', model, terms, limit };
}

/** `(leads, lead_count)` as returned by `_search_and_format_leads` (:41). */
export type LeadSearchResult = readonly [leads: readonly LeadFormatValues[], leadCount: number];

/**
 * `_search_and_format_leads` (:34-41) after the two searches: every lead of
 * the limited page is formatted and the total count is returned beside it.
 */
export function formatLeadSearchResult(
  leads: readonly LeadFormatInput[],
  leadCount: number,
): LeadSearchResult {
  return [leads.map(formatLead), leadCount];
}
