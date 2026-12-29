// Pure port of crm.lead.search_geo_partner.
// Source: odoo-old/addons/website_crm_partner_assign/models/crm_lead.py:146-217
// The ORM searches and the closest-partner SQL stay in the caller: this port
// filters a supplied partner list.
//
// Odoo searches with active_test on, so inactive partners never match; the
// `active` flag models that. The closest-partner SQL fallback (:195-209) is a
// Gap in docs/diff/website_crm_partner_assign.md.

export interface GeoPartner {
  readonly id: bigint;
  readonly weight: number;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly countryId: bigint | null;
  /** `res.partner.active`; undefined means active (the ORM default). */
  readonly active?: boolean;
}

export interface GeoSearchBox {
  readonly latitudeDelta: number;
  readonly longitudeDelta: number;
}

/** The three bounding boxes, in search order (crm_lead.py:157-184). */
export const GEO_PARTNER_SEARCH_BOXES: readonly GeoSearchBox[] = Object.freeze([
  Object.freeze({ latitudeDelta: 2, longitudeDelta: 1.5 }),
  Object.freeze({ latitudeDelta: 4, longitudeDelta: 3 }),
  Object.freeze({ latitudeDelta: 8, longitudeDelta: 8 }),
]);

/** Python float truthiness: only 0 is falsy. */
function isTruthyFloat(value: number): boolean {
  return value !== 0;
}

interface GeoQuery {
  readonly latitude: number;
  readonly longitude: number;
  readonly countryId: bigint;
  readonly declinedPartnerIds: ReadonlySet<bigint>;
}

function matchesBox(partner: GeoPartner, query: GeoQuery, box: GeoSearchBox): boolean {
  if (!(partner.weight > 0) || partner.active === false) {
    return false;
  }
  if (partner.latitude === null || partner.longitude === null) {
    return false;
  }
  if (!(partner.latitude > query.latitude - box.latitudeDelta)) {
    return false;
  }
  if (!(partner.latitude < query.latitude + box.latitudeDelta)) {
    return false;
  }
  if (!(partner.longitude > query.longitude - box.longitudeDelta)) {
    return false;
  }
  if (!(partner.longitude < query.longitude + box.longitudeDelta)) {
    return false;
  }
  if (partner.countryId !== query.countryId) {
    return false;
  }
  return !query.declinedPartnerIds.has(partner.id);
}

function matchesCountry(partner: GeoPartner, query: GeoQuery): boolean {
  return (
    partner.weight > 0 &&
    partner.active !== false &&
    partner.countryId === query.countryId &&
    !query.declinedPartnerIds.has(partner.id)
  );
}

export interface GeoPartnerFilterQuery {
  readonly latitude: number;
  readonly longitude: number;
  readonly countryId: bigint;
  readonly declinedPartnerIds?: readonly bigint[];
  /** Defaults to the smallest box. */
  readonly box?: GeoSearchBox;
}

/**
 * One bounding-box search (crm_lead.py:158-164): weight above zero, both
 * coordinates strictly inside the box, same country, not declined.
 */
export function filterGeoPartners(
  partners: readonly GeoPartner[],
  query: GeoPartnerFilterQuery,
): GeoPartner[] {
  const resolved: GeoQuery = {
    latitude: query.latitude,
    longitude: query.longitude,
    countryId: query.countryId,
    declinedPartnerIds: new Set(query.declinedPartnerIds ?? []),
  };
  const box = query.box ?? GEO_PARTNER_SEARCH_BOXES[0];
  return partners.filter((partner) => matchesBox(partner, resolved, box));
}

export interface GeoSearchLead {
  readonly countryId: bigint | null;
  readonly latitude: number;
  readonly longitude: number;
  readonly declinedPartnerIds?: readonly bigint[];
}

/**
 * The candidate search of `search_geo_partner` (crm_lead.py:150-193): only a
 * lead with a country and both coordinates searches; the three boxes are
 * tried in order and the first non-empty result wins, then every weighted
 * partner of the country. An unlocated lead gets no candidates (Odoo first
 * geocodes it in assign_geo_localize).
 */
export function selectGeoPartners(
  partners: readonly GeoPartner[],
  lead: GeoSearchLead,
): GeoPartner[] {
  if (!lead.countryId) {
    return [];
  }
  if (!isTruthyFloat(lead.latitude) || !isTruthyFloat(lead.longitude)) {
    return [];
  }
  const query: GeoQuery = {
    latitude: lead.latitude,
    longitude: lead.longitude,
    countryId: lead.countryId,
    declinedPartnerIds: new Set(lead.declinedPartnerIds ?? []),
  };
  for (const box of GEO_PARTNER_SEARCH_BOXES) {
    const matches = partners.filter((partner) => matchesBox(partner, query, box));
    if (matches.length > 0) {
      return matches;
    }
  }
  return partners.filter((partner) => matchesCountry(partner, query));
}

export interface WeightedPartner {
  readonly weight: number;
}

/**
 * `random.choices(population, weights)[0]` for one draw: the draw in [0, 1)
 * is scaled by the total weight and the first cumulative weight strictly
 * greater than it wins (Python's `bisect`). Returns null when the total
 * weight is not positive, where Python raises ValueError. Non-negative
 * weights are required, as in Python.
 */
export function weightedPartnerChoice<T extends WeightedPartner>(
  population: readonly T[],
  draw: number,
): T | null {
  if (!(draw >= 0 && draw < 1)) {
    throw new RangeError('draw must be in [0, 1)');
  }
  let total = 0;
  for (const item of population) {
    if (!(item.weight >= 0)) {
      throw new RangeError('weights must be non-negative');
    }
    total += item.weight;
  }
  if (!(total > 0)) {
    return null;
  }
  const target = draw * total;
  let cumulative = 0;
  for (const item of population) {
    cumulative += item.weight;
    if (target < cumulative) {
      return item;
    }
  }
  return population[population.length - 1] ?? null;
}

export interface SearchGeoPartnerLead extends GeoSearchLead {
  readonly id: bigint;
}

export interface SearchGeoPartnerInput {
  readonly leads: readonly SearchGeoPartnerLead[];
  readonly partners: readonly GeoPartner[];
  /**
   * One uniform draw in [0, 1) per lead that gets candidates, in lead order;
   * Odoo draws from the global random generator.
   */
  readonly draws: readonly number[];
}

/**
 * `search_geo_partner` (crm_lead.py:146-217): the partner chosen by weighted
 * draw for every lead that finds candidates, keyed by lead id in lead order.
 * A lead without country or coordinates is skipped. Each assignment consumes
 * one draw; a missing draw is an error rather than a silent zero.
 */
export function searchGeoPartner(input: SearchGeoPartnerInput): ReadonlyMap<bigint, bigint> {
  const result = new Map<bigint, bigint>();
  let drawIndex = 0;
  for (const lead of input.leads) {
    const candidates = selectGeoPartners(input.partners, lead);
    if (candidates.length === 0) {
      continue;
    }
    if (drawIndex >= input.draws.length) {
      throw new RangeError('a draw is required for every assigned lead');
    }
    const chosen = weightedPartnerChoice<GeoPartner>(candidates, input.draws[drawIndex]);
    drawIndex += 1;
    if (chosen) {
      result.set(lead.id, chosen.id);
    }
  }
  return result;
}
