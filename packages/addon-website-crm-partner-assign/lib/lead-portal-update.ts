// Pure ports of the crm.lead portal form values.
// Source: odoo-old/addons/website_crm_partner_assign/models/crm_lead.py
//   update_lead_portal                :252-284
//   update_contact_details_from_portal :286-292
//   create_opp_portal                 :300-326
// Writes, activities, sudo and creates stay in the caller.

import type { TagCommand } from './lead-portal';

export interface LeadPortalUpdateInput {
  readonly expectedRevenue: number;
  readonly probability: number;
  readonly priority: string;
  readonly dateDeadline: string | null;
  readonly activityTypeId: bigint | null;
  readonly activitySummary: string | null;
  readonly activityDateDeadline: string | null;
}

export interface LeadPortalValues {
  readonly expectedRevenue: number;
  /** 0 becomes false, like `values['probability'] or False`. */
  readonly probability: number | false;
  readonly priority: string;
  /** An empty deadline becomes false. */
  readonly dateDeadline: string | false;
}

export interface ActivityValues {
  readonly activityTypeId: bigint | null;
  readonly summary: string | null;
  readonly dateDeadline: string;
}

export type LeadPortalActivityUpdate =
  | { readonly action: 'write'; readonly activityId: bigint; readonly values: ActivityValues }
  | { readonly action: 'create'; readonly values: ActivityValues }
  | null;

export interface LeadPortalUpdateResult {
  readonly leadValues: LeadPortalValues;
  readonly activity: LeadPortalActivityUpdate;
}

/**
 * `update_lead_portal` (crm_lead.py:252-284): the lead values, plus the
 * activity decision: only the current user's first activity is written, and
 * a new activity is created when none exists. The caller adds the model,
 * record and user to the create values and performs the writes.
 */
export function computeLeadPortalUpdate(
  input: LeadPortalUpdateInput,
  userActivityId: bigint | null,
): LeadPortalUpdateResult {
  const leadValues: LeadPortalValues = {
    expectedRevenue: input.expectedRevenue,
    probability: input.probability || false,
    priority: input.priority,
    dateDeadline: input.dateDeadline || false,
  };
  let activity: LeadPortalActivityUpdate = null;
  if (input.activityDateDeadline) {
    const values: ActivityValues = {
      activityTypeId: input.activityTypeId,
      summary: input.activitySummary,
      dateDeadline: input.activityDateDeadline,
    };
    activity =
      userActivityId !== null
        ? { action: 'write', activityId: userActivityId, values }
        : { action: 'create', values };
  }
  return { leadValues, activity };
}

/** Fields `update_contact_details_from_portal` allows (crm_lead.py:288-289). */
export const PORTAL_CONTACT_DETAIL_FIELDS = Object.freeze([
  'partner_name',
  'phone',
  'email_from',
  'street',
  'street2',
  'city',
  'zip',
  'state_id',
  'country_id',
] as const);

/**
 * `update_contact_details_from_portal` validation (crm_lead.py:286-292):
 * Odoo's English UserError message for the first rejected keys, or null.
 */
export function validatePortalContactDetails(
  values: Readonly<Record<string, unknown>>,
): string | null {
  const allowed: readonly string[] = PORTAL_CONTACT_DETAIL_FIELDS;
  const rejected = Object.keys(values).filter((key) => !allowed.includes(key));
  if (rejected.length === 0) {
    return null;
  }
  return `Not allowed to update the following field(s): ${rejected.join(', ')}.`;
}

export interface OpportunityAccessInput {
  readonly partnerGradeId: bigint | null;
  readonly commercialPartnerGradeId: bigint | null;
}

/** `create_opp_portal` access check (crm_lead.py:302-303): a grade is required. */
export function canCreatePortalOpportunity(input: OpportunityAccessInput): boolean {
  return Boolean(input.partnerGradeId || input.commercialPartnerGradeId);
}

export interface PortalOpportunityFormValues {
  readonly contactName: string;
  readonly title: string;
  readonly description: string;
}

export interface PortalOpportunityValues {
  readonly contactName: string;
  readonly name: string;
  readonly description: string;
  readonly priority: '2';
  readonly partnerAssignedId: bigint;
  readonly tagIds?: readonly TagCommand[];
}

export type PortalOpportunityResult =
  | { readonly errors: 'All fields are required!' }
  | { readonly values: PortalOpportunityValues };

/**
 * `create_opp_portal` values (crm_lead.py:306-319): all three fields are
 * required, the commercial partner is assigned and the "own opportunity" tag
 * is added when it exists. The create and the salesman assignment are the
 * caller's.
 */
export function computePortalOpportunityValues(
  form: PortalOpportunityFormValues,
  context: { readonly commercialPartnerId: bigint; readonly ownTagId: bigint | null },
): PortalOpportunityResult {
  if (!(form.contactName && form.description && form.title)) {
    return { errors: 'All fields are required!' };
  }
  const values: {
    contactName: string;
    name: string;
    description: string;
    priority: '2';
    partnerAssignedId: bigint;
    tagIds?: TagCommand[];
  } = {
    contactName: form.contactName,
    name: form.title,
    description: form.description,
    priority: '2',
    partnerAssignedId: context.commercialPartnerId,
  };
  if (context.ownTagId !== null) {
    values.tagIds = [[4, context.ownTagId, false]];
  }
  return { values };
}
