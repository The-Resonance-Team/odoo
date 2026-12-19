// Pure ports of the crm.lead._iap_enrich_from_response mapping.
// Source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py (pinned
// 67611077d3ee) :158-207. Searches, writes and chatter are the caller's.

export interface EnrichLeadRecord {
  readonly partnerName: string | null;
  readonly revealId: string | null;
  readonly street: string | null;
  readonly city: string | null;
  readonly zip: string | null;
  readonly phone: string | null;
  readonly countryId: bigint | null;
  readonly stateId: bigint | null;
}

/** The company payload returned by iap.enrich.api._request_enrich for one lead. */
export interface EnrichCompanyData {
  readonly name?: string | null;
  readonly clearbit_id?: string | null;
  readonly location?: string | null;
  readonly city?: string | null;
  readonly postal_code?: string | null;
  readonly phone_numbers?: readonly string[] | null;
  readonly country_code?: string | null;
  readonly state_code?: string | null;
  readonly [field: string]: unknown;
}

/** Direct field writes: Odoo `values` (crm_lead.py:175-183) without the id lookups. */
export interface EnrichLeadValues {
  readonly iapEnrichDone: true;
  readonly partnerName?: string;
  readonly revealId?: string;
  readonly street?: string;
  readonly city?: string;
  readonly zip?: string;
  readonly phone?: string;
}

/** The ORM searches Odoo performs inline (crm_lead.py:184-194), as codes to resolve. */
export interface EnrichLeadLookups {
  /** Upper-cased code for res.country, when the lead had no country (crm_lead.py:184-186). */
  readonly countryCode: string | null;
  /** Code for res.country.state, matched as-is, not upper-cased (crm_lead.py:189-194). */
  readonly stateCode: string | null;
  /** Whether the state search is scoped to the lead's country or the resolved one. */
  readonly stateCountry: 'lead' | 'resolved' | null;
}

export interface EnrichLeadPlan {
  readonly values: EnrichLeadValues;
  readonly lookups: EnrichLeadLookups;
}

type MutableEnrichLeadValues = { -readonly [K in keyof EnrichLeadValues]: EnrichLeadValues[K] };

/**
 * The per-lead mapping of `_iap_enrich_from_response` (crm_lead.py:175-196).
 * Odoo zips lead_fields ['partner_name', 'reveal_id', 'street', 'city', 'zip']
 * with iap_fields ['name', 'clearbit_id', 'location', 'city', 'postal_code']
 * and fills only empty lead fields from truthy response values (:176-180). The
 * phone takes the first phone number (:182-183), the country code is
 * upper-cased (:184-186), and a state code is only searched when the state is
 * empty, a country exists and the response has a state code (:189-194).
 */
export function computeEnrichLeadPlan(
  lead: EnrichLeadRecord,
  iapData: EnrichCompanyData,
): EnrichLeadPlan {
  const values: MutableEnrichLeadValues = { iapEnrichDone: true };
  if (!lead.partnerName && iapData.name) values.partnerName = iapData.name;
  if (!lead.revealId && iapData.clearbit_id) values.revealId = iapData.clearbit_id;
  if (!lead.street && iapData.location) values.street = iapData.location;
  if (!lead.city && iapData.city) values.city = iapData.city;
  if (!lead.zip && iapData.postal_code) values.zip = iapData.postal_code;
  if (!lead.phone && iapData.phone_numbers && iapData.phone_numbers.length > 0) {
    values.phone = iapData.phone_numbers[0];
  }

  let countryCode: string | null = null;
  let stateCountry: EnrichLeadLookups['stateCountry'] = null;
  if (!lead.countryId && iapData.country_code) {
    countryCode = iapData.country_code.toUpperCase();
    stateCountry = 'resolved';
  } else if (lead.countryId) {
    stateCountry = 'lead';
  }
  const stateCode =
    !lead.stateId && stateCountry !== null && iapData.state_code ? iapData.state_code : null;
  if (stateCode === null) stateCountry = null;

  return { values, lookups: { countryCode, stateCode, stateCountry } };
}

export type EnrichResponseEntry =
  | { readonly leadId: bigint; readonly status: 'not-found' }
  | { readonly leadId: bigint; readonly status: 'enriched'; readonly data: EnrichCompanyData };

/**
 * The loop over search results of `_iap_enrich_from_response` (crm_lead.py:164-173):
 * the response is keyed by the stringified lead id; a missing, false or empty
 * payload marks the lead done with the notfound template instead of enriching
 * it. `leadIds` is the caller's search result, in its order.
 */
export function planEnrichResponses(
  leadIds: readonly bigint[],
  response: Readonly<Record<string, EnrichCompanyData | false | null | undefined>>,
): readonly EnrichResponseEntry[] {
  return leadIds.map((leadId) => {
    const data = response[String(leadId)];
    if (!data || Object.keys(data).length === 0) {
      return { leadId, status: 'not-found' };
    }
    return { leadId, status: 'enriched', data };
  });
}

/** The English source of `_("Lead enriched based on email address")` (crm_lead.py:199). */
export const ENRICH_FLAVOR_TEXT = 'Lead enriched based on email address';

/**
 * The template values of the enrich_company post (crm_lead.py:198-204): the
 * response payload plus flavor_text, which overwrites an existing key like the
 * source's dict assignment. The input is not mutated; translations are not
 * ported.
 */
export function buildEnrichTemplateValues(
  iapData: EnrichCompanyData,
  flavorText: string = ENRICH_FLAVOR_TEXT,
): Record<string, unknown> {
  return { ...iapData, flavor_text: flavorText };
}
