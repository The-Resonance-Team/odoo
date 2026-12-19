// Pure res.partner decisions around geolocation.
// Source: odoo-old/addons/base_geolocalize/models/res_partner.py
//   fields                        :8-11
//   _compute_should_be_geolocalized :13-16
//   _is_geolocalized              :18-20
//   _geo_localize                 :22-30
//   geo_localize                  :32-67
//   write                         :69-77
//   _cron_geolocalize             :79-86
// and odoo-old/odoo/addons/base/models/res_partner.py
//   _is_geolocalized              :1802-1804
// The ORM computes, the writes, the bus notification and the cron are the
// caller's; these functions return the decision or the values to write.

import type { GeoAddressFields } from './address';
import type { Coordinate } from './responses';

/** The partner values the geolocation decisions read. */
export interface PartnerGeoRecord {
  readonly partnerLatitude?: number | null;
  readonly partnerLongitude?: number | null;
  readonly shouldBeGeolocalized?: boolean;
}

/**
 * `_is_geolocalized` of base (res_partner.py:1802-1804):
 * `bool(partner_latitude or partner_longitude)`; a zero is falsy.
 */
export function isGeolocalized(partner: PartnerGeoRecord): boolean {
  return Boolean(partner.partnerLatitude || partner.partnerLongitude);
}

/**
 * The base_geolocalize override (res_partner.py:18-20): geolocalized and not
 * flagged for re-geolocalization.
 */
export function isGeolocalizedWithFlag(partner: PartnerGeoRecord): boolean {
  return isGeolocalized(partner) && !partner.shouldBeGeolocalized;
}

/**
 * `_compute_should_be_geolocalized` (res_partner.py:13-16): the flag stays
 * set, or is set when the partner has coordinates. (Odoo ORs the previous flag
 * with the overridden `_is_geolocalized`, which reduces to the coordinates.)
 */
export function computeShouldBeGeolocalized(
  previous: boolean | null | undefined,
  partner: PartnerGeoRecord,
): boolean {
  return Boolean(previous) || isGeolocalized(partner);
}

/** The partner address fields `_geo_localize` passes (res_partner.py:43-49). */
export interface PartnerAddress {
  readonly street?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly stateName?: string | null;
  readonly countryName?: string | null;
}

/** `partner.street, partner.zip, partner.city, partner.state_id.name, partner.country_id.name`. */
export function geoAddressFromPartner(partner: PartnerAddress): GeoAddressFields {
  return {
    street: partner.street,
    zip: partner.zip,
    city: partner.city,
    state: partner.stateName,
    country: partner.countryName,
  };
}

/** The two address queries of `_geo_localize` (res_partner.py:22-30). */
export interface GeoLocalizeQueryPlan {
  readonly primary: GeoAddressFields;
  readonly fallback: GeoAddressFields;
  readonly forceCountry: string | null;
}

/**
 * `_geo_localize` (res_partner.py:22-30): query the full address first, then
 * city/state/country when the first query found nothing. Both calls force the
 * country.
 */
export function planGeoLocalizeQueries(fields: GeoAddressFields): GeoLocalizeQueryPlan {
  return {
    primary: {
      street: fields.street,
      zip: fields.zip,
      city: fields.city,
      state: fields.state,
      country: fields.country,
    },
    fallback: { city: fields.city, state: fields.state, country: fields.country },
    forceCountry: fields.country || null,
  };
}

/**
 * `_geo_localize` (res_partner.py:26-30): the fallback result is used only
 * when the primary result is None; a (0, 0) tuple is a result.
 */
export function selectGeoLocalizeResult(
  primary: Coordinate | null,
  fallback: Coordinate | null,
): Coordinate | null {
  return primary ?? fallback;
}

/** The context flags `geo_localize` checks (res_partner.py:34-40). */
export interface GeoLocalizeContext {
  readonly forceGeoLocalize?: boolean;
  readonly importFile?: boolean;
  readonly currentTest?: boolean;
  readonly registryReady: boolean;
  readonly installDemo?: boolean;
}

/**
 * `geo_localize` guard (res_partner.py:34-40): unless forced, skip during an
 * import, a test, an unready registry or demo installation.
 */
export function shouldSkipGeoLocalize(context: GeoLocalizeContext): boolean {
  if (context.forceGeoLocalize) return false;
  return Boolean(
    context.importFile || context.currentTest || !context.registryReady || context.installDemo,
  );
}

/** The write `geo_localize` performs after a match (res_partner.py:51-57). */
export interface PartnerGeoWrite {
  readonly partnerLatitude: number;
  readonly partnerLongitude: number;
  readonly dateLocalization: string;
  readonly shouldBeGeolocalized: false;
}

/**
 * `geo_localize` write values (res_partner.py:51-57); `today` is
 * `fields.Date.context_today(partner)`, supplied by the caller. No result
 * means no write.
 */
export function planPartnerGeoLocalizeWrite(
  result: Coordinate | null,
  today: string,
): PartnerGeoWrite | null {
  if (!result) return null;
  return {
    partnerLatitude: result[0],
    partnerLongitude: result[1],
    dateLocalization: today,
    shouldBeGeolocalized: false,
  };
}

/** The `simple_notification` payload of a failed batch (res_partner.py:60-66). */
export interface GeoLocalizeNotification {
  readonly type: 'danger';
  readonly title: 'Warning';
  readonly message: string;
}

/**
 * The warning shown when some partners could not be localized
 * (res_partner.py:60-66), with Odoo's exact message; the caller translates.
 */
export function buildGeoLocalizeNotification(
  partnerDisplayNames: readonly string[],
): GeoLocalizeNotification | null {
  if (partnerDisplayNames.length === 0) return null;
  return {
    type: 'danger',
    title: 'Warning',
    message: `No match found for ${partnerDisplayNames.join(', ')} address(es).`,
  };
}

/** `if partners_not_geo_localized and not self.env.context.get('cron_id')` (:60). */
export function shouldNotifyGeoLocalizeFailure(
  hasUnmatchedPartners: boolean,
  cronId: unknown,
): boolean {
  return hasUnmatchedPartners && !cronId;
}

/** What `write` checks before triggering the cron (res_partner.py:69-77). */
export interface RegeolocalizeWriteInput {
  readonly changedFields: Iterable<string>;
  /** `partner._display_address_depends()`, from the base addon. */
  readonly displayAddressDepends: readonly string[];
  readonly anyShouldBeGeolocalized: boolean;
  readonly cronExists: boolean;
}

/**
 * `write` trigger (res_partner.py:69-77): an address field changed on at
 * least one flagged partner, and the cron record exists.
 */
export function shouldTriggerRegeolocalizeOnWrite(input: RegeolocalizeWriteInput): boolean {
  if (!input.anyShouldBeGeolocalized || !input.cronExists) return false;
  const depends = new Set(input.displayAddressDepends);
  for (const field of input.changedFields) {
    if (depends.has(field)) return true;
  }
  return false;
}

/**
 * `_cron_geolocalize` progress (res_partner.py:79-83): the number of records
 * left is the batch size found when it is incomplete, otherwise the full
 * count of the domain.
 */
export function cronProgressRemaining(
  foundCount: number,
  batchSize: number,
  totalCount: number,
): number {
  return foundCount < batchSize ? foundCount : totalCount;
}
