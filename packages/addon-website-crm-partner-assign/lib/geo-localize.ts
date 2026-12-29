// Pure ports of crm.lead geolocation values.
// Source: odoo-old/addons/website_crm_partner_assign/models/crm_lead.py
//   assign_geo_localize     :115-136
//   _prepare_customer_values :138-144
// Writes, geocoding and partner creation stay in the caller.

export interface PartnerCoordinates {
  readonly partnerLatitude: number;
  readonly partnerLongitude: number;
}

/**
 * Python float truthiness: only 0 is falsy (NaN is truthy, unlike JavaScript's
 * `Boolean`).
 */
function isTruthyFloat(value: number): boolean {
  return value !== 0;
}

/**
 * The first branch of `assign_geo_localize` (crm_lead.py:116-121): when both
 * coordinates are set they are written back and the method stops; otherwise
 * the lead is geocoded (see selectLeadsForGeoLocalize).
 */
export function buildPartnerCoordinates(
  latitude: number,
  longitude: number,
): PartnerCoordinates | null {
  if (!isTruthyFloat(latitude) || !isTruthyFloat(longitude)) {
    return null;
  }
  return { partnerLatitude: latitude, partnerLongitude: longitude };
}

export interface GeoLocalizeLead {
  readonly id: bigint;
  readonly latitude: number;
  readonly longitude: number;
  readonly countryId: bigint | null;
  readonly street: string | null;
  readonly zip: string | null;
  readonly city: string | null;
  readonly stateName: string | null;
  readonly countryName: string | null;
}

export interface GeoLocalizeAddress {
  readonly street: string | null;
  readonly zip: string | null;
  readonly city: string | null;
  readonly stateName: string | null;
  readonly countryName: string | null;
}

export interface GeoLocalizeCandidate {
  readonly leadId: bigint;
  readonly address: GeoLocalizeAddress;
}

/**
 * The loop of `assign_geo_localize` (crm_lead.py:122-135): already located
 * leads are skipped and only leads with a country are geocoded. The
 * `res.partner._geo_localize` call stays in the caller.
 */
export function selectLeadsForGeoLocalize(
  leads: readonly GeoLocalizeLead[],
): GeoLocalizeCandidate[] {
  const candidates: GeoLocalizeCandidate[] = [];
  for (const lead of leads) {
    if (isTruthyFloat(lead.latitude) && isTruthyFloat(lead.longitude)) {
      continue;
    }
    if (!lead.countryId) {
      continue;
    }
    candidates.push({
      leadId: lead.id,
      address: {
        street: lead.street,
        zip: lead.zip,
        city: lead.city,
        stateName: lead.stateName,
        countryName: lead.countryName,
      },
    });
  }
  return candidates;
}

/**
 * `_prepare_customer_values` (crm_lead.py:138-144): the parent values plus
 * the lead coordinates. The partner creation itself is the caller's.
 */
export function addPartnerCoordinates<T extends object>(
  baseValues: T,
  coordinates: { readonly latitude: number; readonly longitude: number },
): T & PartnerCoordinates {
  return {
    ...baseValues,
    partnerLatitude: coordinates.latitude,
    partnerLongitude: coordinates.longitude,
  };
}
