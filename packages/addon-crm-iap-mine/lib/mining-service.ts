// Pure ports of the IAP search payload, endpoint and response branches of
// crm.iap.lead.mining.request.
// Source: odoo-old/addons/crm_iap_mine/models/crm_iap_lead_mining_request.py
//   _prepare_iap_payload :167-189
//   _perform_request    :191-224
//   _iap_contact_mining :226-228
// The HTTP RPC, account token, database uuid and reveal-id exclusion stay in
// the caller.

import type { CompanyData } from './lead-values';
import { DEFAULT_ENDPOINT } from './lead-mining';

export interface PayloadCountryState {
  readonly id: bigint;
  readonly code: string;
}

export interface PayloadCountry {
  readonly code: string;
  readonly states: readonly PayloadCountryState[];
}

export interface PayloadIndustry {
  readonly sicGroup: number;
}

export interface PrepareIapPayloadInput {
  readonly leadNumber: number;
  readonly countries: readonly PayloadCountry[];
  readonly stateIds: readonly bigint[];
  readonly filterOnSize: boolean;
  readonly companySizeMin: number;
  readonly companySizeMax: number;
  readonly industries: readonly PayloadIndustry[];
}

export interface IapMiningPayload {
  readonly lead_number: number;
  readonly search_type: 'companies';
  readonly countries: readonly {
    readonly code: string;
    readonly states: readonly string[];
  }[];
  readonly company_size_min?: number;
  readonly company_size_max?: number;
  readonly sic_groups?: readonly number[];
}

/**
 * `_prepare_iap_payload` (:167-189): the search criteria sent to the reveal
 * service. States are kept per country; size and SIC groups are sent only
 * when set.
 */
export function prepareIapPayload(input: PrepareIapPayloadInput): IapMiningPayload {
  const selectedStateIds = new Set(input.stateIds);
  return {
    lead_number: input.leadNumber,
    search_type: 'companies',
    countries: input.countries.map((country) => ({
      code: country.code,
      states: country.states
        .filter((state) => selectedStateIds.has(state.id))
        .map((state) => state.code),
    })),
    ...(input.filterOnSize
      ? { company_size_min: input.companySizeMin, company_size_max: input.companySizeMax }
      : {}),
    ...(input.industries.length > 0
      ? { sic_groups: input.industries.map((industry) => industry.sicGroup) }
      : {}),
  };
}

export interface MiningCompanyResponse {
  readonly credit_error?: boolean | null;
  readonly data?: readonly CompanyData[] | null;
}

export type MiningResponseOutcome =
  | { readonly errorType: 'credits'; readonly state: 'error'; readonly data: null }
  | { readonly errorType: 'no_result'; readonly state: null; readonly data: null }
  | { readonly errorType: null; readonly state: null; readonly data: readonly CompanyData[] };

/**
 * `_perform_request` (:191-224): credit errors win over data, an empty data
 * list is "no result", and the state is only set to error for credits. The
 * exception-to-UserError wrapper stays in the caller.
 */
export function classifyMiningResponse(response: MiningCompanyResponse): MiningResponseOutcome {
  if (response.credit_error) {
    return { errorType: 'credits', state: 'error', data: null };
  }
  if (!response.data || response.data.length === 0) {
    return { errorType: 'no_result', state: null, data: null };
  }
  return { errorType: null, state: null, data: response.data };
}

/**
 * `_iap_contact_mining` (:226-228): the DnB search endpoint, from the
 * `reveal.endpoint` config parameter or its default.
 */
export function iapContactMiningEndpoint(endpoint: string = DEFAULT_ENDPOINT): string {
  return `${endpoint}/api/dnb/1/search_by_criteria`;
}
