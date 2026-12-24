// Pure ports of res.partner behavior added by website_crm_partner_assign.
// Source: odoo-old/addons/website_crm_partner_assign/models/res_partner.py
//   default_get                       :9-19
//   _compute_implemented_partner_count :42-52
//   _compute_partner_weight           :54-57
//   _get_contact_opportunities_domain  :59-61
//   _compute_opportunity_count        :63-84
//   write                             :86-100
// The ORM default_get, read_group, searches and writes stay in the caller.

/** `res.partner.grade.partner_weight` default (res_partner_grade.py:10). */
export const PARTNER_GRADE_WEIGHT_DEFAULT = 1;

export interface PartnerDefaultInput {
  readonly requestedFields: readonly string[];
  readonly defaults: Readonly<Record<string, bigint | null>>;
  /** `env.context.get('partner_set_default_grade_activation')`. */
  readonly setDefaultGradeActivation: boolean;
  /** First grade ordered by sequence, null when none exists. */
  readonly lowestGradeId: bigint | null;
  /** First activation ordered by sequence, null when none exists. */
  readonly lowestActivationId: bigint | null;
}

/**
 * `default_get` (res_partner.py:9-19): with the context flag, a requested
 * grade or activation that has no default gets the lowest one. Returns a new
 * object; the searches are the caller's.
 */
export function computePartnerDefaultValues(
  input: PartnerDefaultInput,
): Record<string, bigint | null> {
  const result: Record<string, bigint | null> = { ...input.defaults };
  if (!input.setDefaultGradeActivation) {
    return result;
  }
  if (input.requestedFields.includes('grade_id') && !result.grade_id) {
    result.grade_id = input.lowestGradeId;
  }
  if (input.requestedFields.includes('activation') && !result.activation) {
    result.activation = input.lowestActivationId;
  }
  return result;
}

export interface AssignedPartnerCountRow {
  readonly assignedPartnerId: bigint;
  readonly count: number;
}

/**
 * `_compute_implemented_partner_count` (res_partner.py:42-52): the read_group
 * count of published implementation references per assigned partner, 0 for a
 * partner without rows.
 */
export function computeImplementedPartnerCount(
  partnerIds: readonly bigint[],
  rows: readonly AssignedPartnerCountRow[],
): ReadonlyMap<bigint, number> {
  const grouped = new Map<bigint, number>();
  for (const row of rows) {
    grouped.set(row.assignedPartnerId, row.count);
  }
  const result = new Map<bigint, number>();
  for (const id of partnerIds) {
    result.set(id, grouped.get(id) ?? 0);
  }
  return result;
}

/**
 * `_compute_partner_weight` (res_partner.py:54-57): the grade weight, or 0
 * without a grade. Pass null when `grade_id` is empty.
 */
export function computePartnerWeight(gradePartnerWeight: number | null): number {
  return gradePartnerWeight ?? 0;
}

export interface ContactOpportunityInput {
  readonly assignedPartnerId: bigint | null;
  readonly partnerId: bigint | null;
  /** `_fetch_children_partners_for_hierarchy().ids`. */
  readonly allPartnerIds: readonly bigint[];
}

/**
 * `_get_contact_opportunities_domain` (res_partner.py:59-61) as a predicate:
 * `partner_assigned_id in all_partners OR partner_id in all_partners`.
 */
export function isContactOpportunity(input: ContactOpportunityInput): boolean {
  const all = new Set(input.allPartnerIds);
  return (
    (input.assignedPartnerId !== null && all.has(input.assignedPartnerId)) ||
    (input.partnerId !== null && all.has(input.partnerId))
  );
}

export interface OpportunityGroupRow {
  readonly assignedPartnerId: bigint | null;
  readonly partnerId: bigint | null;
  readonly count: number;
}

export interface OpportunityCountInput {
  readonly partnerIds: readonly bigint[];
  /** `_read_group(domain, ['partner_assigned_id', 'partner_id'], ['__count'])`. */
  readonly rows: readonly OpportunityGroupRow[];
  /** `parent_id` of every partner reachable from the rows. */
  readonly parentByPartnerId: ReadonlyMap<bigint, bigint | null>;
}

/**
 * `_compute_opportunity_count` (res_partner.py:63-84) for a salesman: each
 * grouped count is added to the requested partners met while walking both
 * the assigned-partner and the partner parent chains, once per row. Odoo
 * relies on parent_id being acyclic; a repeated chain state stops the walk
 * instead of looping forever.
 */
export function computeOpportunityCounts(
  input: OpportunityCountInput,
): ReadonlyMap<bigint, number> {
  const current = new Set(input.partnerIds);
  const counts = new Map<bigint, number>();
  for (const id of input.partnerIds) {
    counts.set(id, 0);
  }
  for (const row of input.rows) {
    let assignedPartnerId = row.assignedPartnerId;
    let partnerId = row.partnerId;
    const seenPartners = new Set<bigint>();
    const walkedStates = new Set<string>();
    while (assignedPartnerId !== null || partnerId !== null) {
      const state = `${assignedPartnerId ?? ''}:${partnerId ?? ''}`;
      if (walkedStates.has(state)) {
        break;
      }
      walkedStates.add(state);
      if (
        assignedPartnerId !== null &&
        current.has(assignedPartnerId) &&
        !seenPartners.has(assignedPartnerId)
      ) {
        counts.set(assignedPartnerId, (counts.get(assignedPartnerId) ?? 0) + row.count);
        seenPartners.add(assignedPartnerId);
      }
      if (partnerId !== null && current.has(partnerId) && !seenPartners.has(partnerId)) {
        counts.set(partnerId, (counts.get(partnerId) ?? 0) + row.count);
        seenPartners.add(partnerId);
      }
      assignedPartnerId =
        assignedPartnerId !== null
          ? (input.parentByPartnerId.get(assignedPartnerId) ?? null)
          : null;
      partnerId = partnerId !== null ? (input.parentByPartnerId.get(partnerId) ?? null) : null;
    }
  }
  return counts;
}

/** Address fields that trigger a geolocation recompute (res_partner.py:96). */
export const PARTNER_ADDRESS_FIELDS = Object.freeze([
  'street',
  'zip',
  'city',
  'state_id',
  'country_id',
] as const);

export interface GeoLocalizePartner {
  readonly id: bigint;
  readonly hasGrade: boolean;
  readonly hasDateLocalization: boolean;
}

export interface PartnerWriteInput {
  readonly isPortalUser: boolean;
  readonly changedFields: readonly string[];
  readonly partners: readonly GeoLocalizePartner[];
}

/**
 * `write` (res_partner.py:86-100): a portal user changing an address field
 * re-geolocates the partners that have a grade and were already localized.
 * Returns the partner ids; the `geo_localize` call stays in the caller.
 */
export function selectPartnersToGeoLocalize(input: PartnerWriteInput): bigint[] {
  const addressFields: readonly string[] = PARTNER_ADDRESS_FIELDS;
  const addressChanged = input.changedFields.some((field) => addressFields.includes(field));
  if (!input.isPortalUser || !addressChanged) {
    return [];
  }
  return input.partners
    .filter((partner) => partner.hasGrade && partner.hasDateLocalization)
    .map((partner) => partner.id);
}
