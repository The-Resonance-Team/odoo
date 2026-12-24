// Pure ports of the crm.iap.lead.helpers lead values.
// Source: odoo-old/addons/crm_iap_mine/models/crm_iap_lead_helpers.py
//   lead_vals_from_response :32-53
//   _find_state_id         :60-65
// Country/state searches stay in the caller: it passes the candidate records
// and these functions decide which one matches.

/** One mined company, as returned by the reveal/DnB service. */
export interface CompanyData {
  readonly country_id?: bigint | null;
  readonly country_code?: string | null;
  readonly domain?: string | null;
  readonly duns?: string | null;
  readonly clearbit_id?: string | null;
  readonly name?: string | null;
  readonly email?: readonly string[] | null;
  readonly phone?: string | null;
  readonly phone_numbers?: readonly string[] | null;
  readonly street?: string | null;
  readonly location?: string | null;
  readonly street2?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly postal_code?: string | null;
  readonly state_code?: string | null;
}

/** A `res.country` candidate for the country-code search. */
export interface CountryRef {
  readonly id: bigint;
  readonly code: string;
}

/** A `res.country.state` candidate for `_find_state_id`. */
export interface StateRef {
  readonly id: bigint;
  readonly code: string;
  readonly countryId: bigint | null;
}

/** Odoo's `(6, 0, ids)` command for a many2many link. */
export type Many2ManySetCommand = readonly [6, 0, readonly bigint[]];

/** The plain vals dict `lead_vals_from_response` builds. */
export interface LeadVals {
  readonly type: string;
  readonly team_id: bigint | null;
  readonly tag_ids: Many2ManySetCommand;
  readonly user_id: bigint | null;
  readonly reveal_id: string;
  readonly name: string;
  readonly partner_name: string;
  readonly email_from: string;
  readonly phone: string;
  readonly website: string | null;
  readonly street: string;
  readonly street2: string | null;
  readonly city: string;
  readonly zip: string;
  readonly country_id: bigint | null;
  readonly state_id: bigint | null;
}

export interface LeadValsInput {
  readonly leadType: string;
  readonly teamId: bigint | null;
  readonly tagIds: readonly bigint[];
  readonly userId: bigint | null;
  readonly companyData: CompanyData;
  /** `res.country` candidates for the country-code search. */
  readonly countries?: readonly CountryRef[];
  /** `res.country.state` candidates for `_find_state_id`. */
  readonly states?: readonly StateRef[];
}

/**
 * `_find_state_id` (crm_iap_lead_helpers.py:60-65): the first state whose code
 * and country both match. Odoo False is null, and a null country matches a
 * state with a null country like an Odoo domain on False.
 */
export function findStateId(
  stateCode: string | null | undefined,
  countryId: bigint | null,
  states: readonly StateRef[],
): bigint | null {
  if (stateCode === null || stateCode === undefined) {
    return null;
  }
  return (
    states.find((state) => state.code === stateCode && state.countryId === countryId)?.id ?? null
  );
}

function firstOrEmpty(values: readonly string[] | null | undefined): string {
  return values?.[0] ?? '';
}

/**
 * `lead_vals_from_response` (crm_iap_lead_helpers.py:32-53): the plain vals
 * dict for one mined company. Odoo False is null and a null value is
 * normalized to the field default; `tag_ids` keeps the `(6, 0, ids)` command.
 * The `_()` message is the English msgid, translation stays in the caller.
 */
export function leadValsFromResponse(input: LeadValsInput): LeadVals {
  const companyData = input.companyData;
  const countryId =
    companyData.country_id ||
    input.countries?.find((country) => country.code === companyData.country_code)?.id ||
    null;
  return {
    type: input.leadType,
    team_id: input.teamId,
    tag_ids: [6, 0, [...input.tagIds]],
    user_id: input.userId,
    reveal_id: companyData.duns || companyData.clearbit_id || '',
    name: `${companyData.name || companyData.domain || ''}'s opportunity`,
    partner_name: companyData.name ?? '',
    email_from: firstOrEmpty(companyData.email),
    phone: companyData.phone || firstOrEmpty(companyData.phone_numbers),
    website: companyData.domain ? `https://${companyData.domain}` : null,
    street: companyData.street || companyData.location || '',
    street2: companyData.street2 ?? null,
    city: companyData.city ?? '',
    zip: companyData.zip || companyData.postal_code || '',
    country_id: countryId,
    state_id: findStateId(companyData.state_code, countryId, input.states ?? []),
  };
}
