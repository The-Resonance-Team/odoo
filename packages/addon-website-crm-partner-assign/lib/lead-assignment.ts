// Pure ports of crm.lead partner assignment values.
// Source: odoo-old/addons/website_crm_partner_assign/models/crm_lead.py
//   _compute_date_partner_assign        :29-35
//   _merge_get_fields                  :64-67
//   assign_salesman_of_assigned_partner :69-78
//   action_assign_partner              :80-93
//   assign_partner                     :95-113
// Recordsets, writes, bus notifications, geocoding and partner searches stay
// in the caller: these functions only decide values. The geolocation values
// live in geo-localize.ts.

import {
  buildPartnerCoordinates,
  selectLeadsForGeoLocalize,
  type GeoLocalizeCandidate,
  type GeoLocalizeLead,
} from './geo-localize';

export interface DatePartnerAssignInput {
  readonly partnerAssignedId: bigint | null;
  /** `fields.Date.context_today(lead)`, already formatted as yyyy-mm-dd. */
  readonly today: string;
}

/**
 * `_compute_date_partner_assign` (crm_lead.py:29-35): an unassigned lead
 * clears the date, an assigned one gets today.
 */
export function computeDatePartnerAssign(input: DatePartnerAssignInput): string | null {
  return input.partnerAssignedId ? input.today : null;
}

/** The fields `_merge_get_fields` appends (crm_lead.py:66). */
export const CRM_LEAD_MERGE_PARTNER_FIELDS = Object.freeze([
  'partner_latitude',
  'partner_longitude',
  'partner_assigned_id',
  'date_partner_assign',
] as const);

/** `_merge_get_fields` (crm_lead.py:64-67): the parent list plus the partner fields. */
export function appendMergePartnerFields(baseFields: readonly string[]): string[] {
  return [...baseFields, ...CRM_LEAD_MERGE_PARTNER_FIELDS];
}

export interface AssignedSalesmanLead {
  readonly id: bigint;
  readonly active: boolean;
  readonly probability: number;
  readonly partnerAssignedId: bigint | null;
  /** `partner_assigned_id.user_id.id`; null when the partner has no user. */
  readonly partnerSalesmanId: bigint | null;
  readonly salesmanId: bigint | null;
}

export interface SalesmanLeadGroup {
  /** Null is Odoo's `False` key when the assigned partner has no user. */
  readonly salesmanId: bigint | null;
  readonly leadIds: readonly bigint[];
}

/**
 * `assign_salesman_of_assigned_partner` (crm_lead.py:69-78): active leads
 * below 100% whose assigned partner has a different salesman are grouped by
 * that salesman, in first-seen order. The grouped write stays in the caller.
 */
export function groupLeadsByAssignedSalesman(
  leads: readonly AssignedSalesmanLead[],
): SalesmanLeadGroup[] {
  const groups = new Map<bigint | null, bigint[]>();
  for (const lead of leads) {
    if (!lead.active || lead.probability >= 100) {
      continue;
    }
    if (lead.partnerAssignedId === null || lead.partnerSalesmanId === lead.salesmanId) {
      continue;
    }
    const leadIds = groups.get(lead.partnerSalesmanId);
    if (leadIds) {
      leadIds.push(lead.id);
    } else {
      groups.set(lead.partnerSalesmanId, [lead.id]);
    }
  }
  return [...groups].map(([salesmanId, leadIds]) => ({ salesmanId, leadIds }));
}

export interface CountryLead {
  readonly id: bigint;
  readonly name: string;
  readonly countryId: bigint | null;
}

export interface CountryLeadSplit {
  readonly withCountry: readonly CountryLead[];
  readonly withoutCountry: readonly CountryLead[];
}

/** `action_assign_partner`'s `filtered` / set difference (crm_lead.py:85-86). */
export function splitLeadsByCountry(leads: readonly CountryLead[]): CountryLeadSplit {
  const withCountry: CountryLead[] = [];
  const withoutCountry: CountryLead[] = [];
  for (const lead of leads) {
    (lead.countryId ? withCountry : withoutCountry).push(lead);
  }
  return { withCountry, withoutCountry };
}

/** The `simple_notification` payload of `action_assign_partner` (crm_lead.py:88-92). */
export interface BusNotification {
  readonly type: 'danger';
  readonly title: string;
  readonly message: string;
}

/**
 * The notification shown when some leads have no country. `mapped('name')`
 * keeps the lead order and duplicates; the English translation is used.
 */
export function buildNoCountryNotification(leadNames: readonly string[]): BusNotification | null {
  if (leadNames.length === 0) {
    return null;
  }
  return {
    type: 'danger',
    title: 'Warning',
    message: `There is no country set in addresses for ${leadNames.join(', ')}.`,
  };
}

export interface ActionAssignPartnerPlan {
  /** Leads the assignment continues on. */
  readonly leadsWithCountry: readonly bigint[];
  readonly notification: BusNotification | null;
}

/**
 * `action_assign_partner` (crm_lead.py:80-93): notify about the leads
 * without a country, then assign the others. The bus send and the assignment
 * write are the caller's.
 */
export function computeActionAssignPartner(leads: readonly CountryLead[]): ActionAssignPartnerPlan {
  const split = splitLeadsByCountry(leads);
  return {
    leadsWithCountry: split.withCountry.map((lead) => lead.id),
    notification: buildNoCountryNotification(split.withoutCountry.map((lead) => lead.name)),
  };
}

export type AssignmentLead = GeoLocalizeLead;

export interface AssignmentPartner {
  readonly id: bigint;
  /** `partner.user_id.ids`. */
  readonly salesmanUserIds: readonly bigint[];
}

export interface PartnerAssignmentStep {
  readonly leadId: bigint;
  readonly partnerId: bigint | null;
  /** Tag to add when no partner was found; null when the tag does not exist. */
  readonly tagId: bigint | null;
  /** The geocoding candidate when the lead is not fully located. */
  readonly geoLocalize: GeoLocalizeCandidate | null;
  /** `_handle_salesmen_assignment` user ids when the partner has a user. */
  readonly salesmanUserIds: readonly bigint[];
}

export interface PartnerAssignmentInput {
  readonly leads: readonly AssignmentLead[];
  /** The `partner_id` argument: forces one partner for every lead. */
  readonly explicitPartnerId: bigint | null;
  /** `search_geo_partner()` output, by lead id (empty with an explicit partner). */
  readonly partnerByLeadId: ReadonlyMap<bigint, bigint>;
  readonly partnerById: ReadonlyMap<bigint, AssignmentPartner>;
  /** `env.ref('...tag_portal_lead_partner_unavailable', False)` id. */
  readonly unavailableTagId: bigint | null;
}

/**
 * `assign_partner` (crm_lead.py:95-113): the chosen partner id is carried to
 * the following leads once a lead found one, because Odoo only looks it up
 * while it is empty; a later lead without a geo partner therefore reuses the
 * previous partner. The writes, the tag command and the salesman assignment
 * stay in the caller.
 */
export function planPartnerAssignment(input: PartnerAssignmentInput): PartnerAssignmentStep[] {
  const steps: PartnerAssignmentStep[] = [];
  let carriedPartnerId = input.explicitPartnerId;
  for (const lead of input.leads) {
    if (carriedPartnerId === null) {
      carriedPartnerId = input.partnerByLeadId.get(lead.id) ?? null;
    }
    if (carriedPartnerId === null) {
      steps.push({
        leadId: lead.id,
        partnerId: null,
        tagId: input.unavailableTagId,
        geoLocalize: null,
        salesmanUserIds: [],
      });
      continue;
    }
    const coordinates = buildPartnerCoordinates(lead.latitude, lead.longitude);
    const geoLocalize = coordinates ? null : (selectLeadsForGeoLocalize([lead])[0] ?? null);
    const partner = input.partnerById.get(carriedPartnerId);
    steps.push({
      leadId: lead.id,
      partnerId: carriedPartnerId,
      tagId: null,
      geoLocalize,
      salesmanUserIds: partner ? [...partner.salesmanUserIds] : [],
    });
  }
  return steps;
}
