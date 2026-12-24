// Pure action, domain and lead-planning values of crm.iap.lead.mining.request.
// Source: odoo-old/addons/crm_iap_mine/models/crm_iap_lead_mining_request.py
//   action_draft                 :265-268
//   action_submit                :270-298
//   action_get_lead_action       :300-304
//   action_get_opportunity_action :306-310
//   _create_leads_from_response  :230-256
//   _lead_vals_from_response     :258-263
// Window action lookups, the sequence, creates and message posts stay in the
// caller.

import type { CompanyData, CountryRef, LeadVals, StateRef } from './lead-values';
import { leadValsFromResponse } from './lead-values';
import type { LeadMiningLeadType } from './lead-mining';

export interface DraftReset {
  readonly name: string;
  readonly state: 'draft';
}

/** `action_draft` (:265-268): reset the request name and state. */
export function resetToDraft(): DraftReset {
  return { name: 'New', state: 'draft' };
}

export type SubmitOutcome =
  | { readonly kind: 'leadAction' }
  | { readonly kind: 'opportunityAction' }
  | { readonly kind: 'reopenModal' }
  | { readonly kind: 'reload' };

export interface SubmitOutcomeInput {
  readonly hasResults: boolean;
  readonly leadType: LeadMiningLeadType;
  readonly isModal: boolean;
}

/**
 * `action_submit` (:270-298): results open the lead or opportunity action;
 * no results reopen the form when already in a modal, else reload it.
 */
export function computeSubmitOutcome(input: SubmitOutcomeInput): SubmitOutcome {
  if (input.hasResults) {
    return input.leadType === 'lead' ? { kind: 'leadAction' } : { kind: 'opportunityAction' };
  }
  return input.isModal ? { kind: 'reopenModal' } : { kind: 'reload' };
}

export interface ReopenModalAction {
  readonly name: string;
  readonly res_model: string;
  readonly views: readonly (readonly [false, 'form'])[];
  readonly target: 'new';
  readonly type: 'ir.actions.act_window';
  readonly res_id: bigint;
  readonly context: Readonly<Record<string, unknown>>;
}

/**
 * The modal branch of `action_submit` (:284-293): reopen the same record with
 * the caller's context plus `edit=True`.
 */
export function buildReopenModalAction(
  requestId: bigint,
  context: Readonly<Record<string, unknown>>,
): ReopenModalAction {
  return {
    name: 'Generate Leads',
    res_model: 'crm.iap.lead.mining.request',
    views: [[false, 'form']],
    target: 'new',
    type: 'ir.actions.act_window',
    res_id: requestId,
    context: { ...context, edit: true },
  };
}

export type MiningDomainLeaf = readonly [string, string, unknown];

/**
 * `action_get_lead_action` / `action_get_opportunity_action` domains
 * (:300-310). The window action itself is looked up from its xmlid by the
 * caller.
 */
export function miningActionDomain(
  leadIds: readonly bigint[],
  leadType: LeadMiningLeadType,
): readonly MiningDomainLeaf[] {
  return [
    ['id', 'in', leadIds],
    ['type', '=', leadType],
  ];
}

export interface EnrichmentCountry {
  readonly id: bigint;
  readonly name: string;
}

export interface EnrichmentTemplateValues extends CompanyData {
  readonly flavor_text: string;
  readonly country: string | null;
  readonly zip_code: string | null;
  readonly country_id: bigint | null;
}

/**
 * The template values `_create_leads_from_response` posts with
 * `iap_mail.enrich_company` (:230-256), with the country already resolved.
 * Odoo mutates the response dict; this returns a new object.
 */
export function enrichmentTemplateValues(
  data: CompanyData,
  country: EnrichmentCountry | null,
): EnrichmentTemplateValues {
  return {
    ...data,
    flavor_text: 'Opportunity created by Odoo Lead Generation',
    country: country?.name ?? null,
    zip_code: data.zip ?? null,
    country_id: country?.id ?? null,
  };
}

export interface MiningLeadContext {
  readonly requestId: bigint;
  readonly leadType: string;
  readonly teamId: bigint | null;
  readonly tagIds: readonly bigint[];
  readonly userId: bigint | null;
  readonly countries?: readonly CountryRef[];
  readonly states?: readonly StateRef[];
}

export interface MiningLeadVals extends LeadVals {
  readonly lead_mining_request_id: bigint;
}

/** `_lead_vals_from_response` (:258-263): helper vals plus the request link. */
export function miningLeadVals(
  context: MiningLeadContext,
  companyData: CompanyData,
): MiningLeadVals {
  const leadVals = leadValsFromResponse({
    leadType: context.leadType,
    teamId: context.teamId,
    tagIds: context.tagIds,
    userId: context.userId,
    companyData,
    countries: context.countries,
    states: context.states,
  });
  return { ...leadVals, lead_mining_request_id: context.requestId };
}
