// Pure ports of crm.lead conversion: opportunity values, partner creation
// inputs and salesman assignment.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _convert_opportunity_data   :1814-1829
//   convert_opportunity         :1831-1842
//   _handle_partner_assignment  :1844-1858
//   _handle_salesmen_assignment :1860-1882
//   _create_customer            :1965-1986
//   _prepare_customer_values    :2006-2038
// Recordsets, searches, mail/chatter, UTM and DML stay in the caller: these
// functions only decide values.

import type { WonStatus } from './probability';

export interface ConvertEligibilityInput {
  readonly active: boolean;
  readonly wonStatus: WonStatus;
}

/**
 * `convert_opportunity` skip rule (crm_lead.py:1833-1835): inactive and
 * already won leads are not converted.
 * Odoo case: test_crm_lead_convert.py:126-151 (`test_lead_convert_base_corner_cases`).
 */
export function canConvertOpportunity(input: ConvertEligibilityInput): boolean {
  return input.active && input.wonStatus !== 'won';
}

export interface ConvertTeamInput {
  /** `team_id` argument; null when the caller passed False. */
  readonly teamId: bigint | null;
  /** `self.team_id.id`. */
  readonly currentTeamId: bigint | null;
}

/**
 * `_convert_opportunity_data` team choice (crm_lead.py:1819):
 * `new_team_id = team_id if team_id else self.team_id.id`. The caller uses it
 * for the stage search.
 * Odoo case: test_crm_lead_convert.py:165-173 (`test_lead_convert_base_w_team`).
 */
export function computeConvertTeamId(input: ConvertTeamInput): bigint | null {
  return input.teamId || input.currentTeamId;
}

export interface ConvertOpportunityInput {
  /** `self.partner_id.id`. */
  readonly partnerId: bigint | null;
  /** `customer.id`; null for the empty res.partner recordset. */
  readonly customerId: bigint | null;
  /** `self.stage_id.id`. */
  readonly stageId: bigint | null;
  /** `self._stage_find(team_id=new_team_id).id`, resolved by the caller. */
  readonly foundStageId: bigint | null;
  /** `env.cr.now()`. */
  readonly now: Date;
}

export interface ConvertOpportunityValues {
  readonly type: 'opportunity';
  readonly dateConversion: Date;
  /** Written only when the customer differs from the lead partner. */
  readonly partnerId?: bigint | null;
  /** Written only when the lead has no stage. */
  readonly stageId?: bigint | null;
}

/**
 * `_convert_opportunity_data` update values (crm_lead.py:1814-1829): the type
 * and conversion date are always written; the partner only when it differs
 * from the lead's (so an existing partner is kept without a write, and an
 * empty customer clears it); a missing stage is replaced by the found one.
 * Odoo cases: test_crm_lead_convert.py:103-124 (`test_lead_convert_base`: new
 * partner, stage kept), :289-311 (`test_lead_convert_same_partner`: same
 * partner, lead values preserved) and :519-... (`test_lead_convert_batch_internals`:
 * a lead without stage gets the team default). The search behind
 * `_stage_find` is the caller's.
 */
export function computeConvertOpportunityValues(
  input: ConvertOpportunityInput,
): ConvertOpportunityValues {
  const values: {
    type: 'opportunity';
    dateConversion: Date;
    partnerId?: bigint | null;
    stageId?: bigint | null;
  } = {
    type: 'opportunity',
    dateConversion: input.now,
  };
  if (input.customerId !== input.partnerId) {
    values.partnerId = input.customerId;
  }
  if (!input.stageId) {
    values.stageId = input.foundStageId;
  }
  return values;
}

export interface CreateCustomerInput {
  /** `self.partner_id.id`; the parent company of the new contact. */
  readonly partnerId: bigint | null;
  readonly contactName: string | null;
  readonly emailFrom: string | null;
  /**
   * `parse_contact_from_email(email_from)[0]`; the parser is not ported
   * (see docs/diff/crm-convert.md).
   */
  readonly emailContactName: string | null;
  /** `self.name`. */
  readonly leadName: string | null;
}

export type CreateCustomerDecision =
  | {
      readonly action: 'create';
      /** `partner_name` argument of `_prepare_customer_values`. */
      readonly partnerName: string | null;
      /** `parent_id` argument: the existing partner company, if any. */
      readonly parentId: bigint | null;
    }
  | { readonly action: 'keep'; readonly partnerId: bigint };

/**
 * `_create_customer` branch (crm_lead.py:1965-1986): a contact name (or the
 * name parsed from the email) creates a contact under the lead's partner,
 * otherwise an existing partner is reused, otherwise a partner named after the
 * lead is created. The `res.partner.create` call itself is the caller's.
 * Odoo cases: test_crm_lead_convert.py:345-386
 * (`test_lead_convert_wizard_new_partner`: the new contact's parent company)
 * and test_crm_lead.py:876-877 (partner created from the email on a lead).
 */
export function computeCreateCustomer(input: CreateCustomerInput): CreateCustomerDecision {
  const contactName = input.contactName || (input.emailFrom ? input.emailContactName : null);
  if (contactName) {
    return { action: 'create', partnerName: contactName, parentId: input.partnerId };
  }
  if (input.partnerId) {
    return { action: 'keep', partnerId: input.partnerId };
  }
  return { action: 'create', partnerName: input.leadName, parentId: null };
}

export interface CustomerPartnerValuesInput {
  /** `partner_name` argument: the future partner name. */
  readonly partnerName: string | null;
  /** `parent_id` argument. */
  readonly parentId: bigint | null;
  /** `env.context.get('default_user_id')`. */
  readonly contextDefaultUserId: bigint | null;
  /** `self.user_id.id`. */
  readonly userId: bigint | null;
  /** `self.description`. */
  readonly description: string | null;
  readonly phone: string | null;
  /** `tools.email_split(email_from)[0]`; the split is not ported. */
  readonly emailFirst: string | null;
  readonly function: string | null;
  readonly street: string | null;
  readonly street2: string | null;
  readonly zip: string | null;
  readonly city: string | null;
  readonly countryId: bigint | null;
  readonly stateId: bigint | null;
  readonly website: string | null;
  /** `self.partner_name`, the lead's company name field. */
  readonly companyName: string | null;
  /** `self.lang_id`; null when unset. */
  readonly lang: { readonly active: boolean; readonly code: string } | null;
}

export interface CustomerPartnerValues {
  readonly name: string | null;
  readonly userId: bigint | null;
  readonly comment: string | null;
  readonly phone: string | null;
  readonly email: string | null;
  readonly function: string | null;
  readonly street: string | null;
  readonly street2: string | null;
  readonly zip: string | null;
  readonly city: string | null;
  readonly countryId: bigint | null;
  readonly stateId: bigint | null;
  readonly website: string | null;
  readonly parentId: bigint | null;
  readonly type: 'contact';
  /** `parent_name`, only without a parent and with a company name. */
  readonly parentName?: string | null;
  /** `lang` code, only for an active language. */
  readonly lang?: string;
}

/**
 * `_prepare_customer_values` (crm_lead.py:2006-2038): the `res.partner`
 * creation values of a converted lead. The context default user wins over the
 * lead's user; `parent_name` is only set without a parent, and the language
 * only when the lead's language is active. `res.partner.create` consumes
 * `parent_name` to create the parent company
 * (odoo-old/odoo/addons/base/models/res_partner.py:1059-1064).
 * Odoo cases: test_crm_lead_convert.py:216-247 (`test_lead_convert_internals`:
 * email, language, phone and name copied from the lead) and :195-214
 * (`test_lead_convert_no_lang`: an archived language is not copied).
 */
export function computeCustomerPartnerValues(
  input: CustomerPartnerValuesInput,
): CustomerPartnerValues {
  return {
    name: input.partnerName,
    userId: input.contextDefaultUserId || input.userId,
    comment: input.description,
    phone: input.phone,
    email: input.emailFirst,
    function: input.function,
    street: input.street,
    street2: input.street2,
    zip: input.zip,
    city: input.city,
    countryId: input.countryId,
    stateId: input.stateId,
    website: input.website,
    parentId: input.parentId,
    type: 'contact',
    ...(!input.parentId && input.companyName ? { parentName: input.companyName } : {}),
    ...(input.lang?.active ? { lang: input.lang.code } : {}),
  };
}

export interface PartnerAssignmentInput {
  readonly leadPartnerId: bigint | null;
  /** `force_partner_id` argument. */
  readonly forcePartnerId: bigint | null;
  readonly createMissing: boolean;
  /** `_create_customer()` outcome, resolved by the caller when it runs. */
  readonly createdPartnerId: bigint | null;
}

/**
 * `_handle_partner_assignment` per lead (crm_lead.py:1853-1858): a forced
 * partner wins, then a lead still without partner gets the created one when
 * `create_missing`. The writes stay in the caller.
 * Odoo cases: test_crm_lead_convert_mass.py:80-120 (`test_mass_convert_internals`:
 * an existing partner is kept, a missing one created) and test_crm_lead.py:876-877.
 */
export function computePartnerAssignment(input: PartnerAssignmentInput): bigint | null {
  let partnerId = input.leadPartnerId;
  if (input.forcePartnerId) {
    partnerId = input.forcePartnerId;
  }
  if (!partnerId && input.createMissing) {
    partnerId = input.createdPartnerId;
  }
  return partnerId;
}

export interface SalesmenAssignmentInput {
  /** `self.ids`, in order. */
  readonly leadIds: readonly bigint[];
  readonly userIds: readonly bigint[];
  readonly teamId: bigint | null;
}

export interface SalesmenAssignment {
  readonly leadIds: readonly bigint[];
  readonly userId: bigint | null;
  readonly teamId: bigint | null;
}

/**
 * `_handle_salesmen_assignment` (crm_lead.py:1860-1882): salesmen are
 * assigned round-robin over the ordered leads (`lead_ids[idx::steps]`); the
 * team is written with each group when given, or alone when there is no
 * salesman. No salesman and no team writes nothing.
 * Odoo case: test_crm_lead_convert_mass.py:22-54 (`test_assignment_salesmen`
 * and `test_assignment_salesmen_wteam`: leads[0::3], [1::3], [2::3]).
 */
export function computeSalesmenAssignment(input: SalesmenAssignmentInput): SalesmenAssignment[] {
  const teamId = input.teamId || null;
  if (input.userIds.length === 0) {
    return teamId ? [{ leadIds: [...input.leadIds], userId: null, teamId }] : [];
  }
  const steps = input.userIds.length;
  return input.userIds.map((userId, index) => ({
    userId,
    teamId,
    leadIds: input.leadIds.filter(
      (_leadId, position) => position >= index && (position - index) % steps === 0,
    ),
  }));
}
