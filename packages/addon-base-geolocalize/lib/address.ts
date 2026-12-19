// Address normalization for the geocoding query string.
// Source: odoo-old/addons/base_geolocalize/models/base_geocoder.py
//   geo_query_address             :42-59
//   _geo_query_address_default    :210-218
//   _geo_query_address_googlemap  :220-227
// The provider record lookup stays in the caller (getGeoProvider).

/** The address fields `geo_query_address` accepts (base_geocoder.py:43). */
export interface GeoAddressFields {
  readonly street?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly state?: string | null;
  readonly country?: string | null;
}

/**
 * `_geo_query_address_default` (base_geocoder.py:210-218): street, the
 * trimmed "zip city" pair, state and country, joined with ", " and with the
 * empty values filtered out (Python's truthiness, so a whitespace-only value
 * is kept).
 */
export function geoQueryAddressDefault(fields: GeoAddressFields = {}): string {
  const { street = null, zip = null, city = null, state = null, country = null } = fields;
  const addressList: readonly (string | null)[] = [
    street,
    `${zip ?? ''} ${city ?? ''}`.trim(),
    state,
    country,
  ];
  return addressList.filter((value): value is string => Boolean(value)).join(', ');
}

/**
 * `_geo_query_address_googlemap` (base_geocoder.py:220-227): Google wants the
 * country qualifier first, e.g. 'Congo, Democratic Republic of the' becomes
 * 'Democratic Republic of the Congo'. The second part keeps its leading space,
 * exactly as Odoo's split/format does, then the default join applies.
 */
export function geoQueryAddressGoogleMap(fields: GeoAddressFields = {}): string {
  let country = fields.country ?? null;
  if (
    country &&
    country.includes(',') &&
    (country.endsWith(' of') || country.endsWith(' of the'))
  ) {
    // Python's split(',', 1): split at the first comma only, keep the rest.
    const comma = country.indexOf(',');
    const before = country.slice(0, comma);
    const after = country.slice(comma + 1);
    country = `${after} ${before}`;
  }
  return geoQueryAddressDefault({ ...fields, country });
}

/** A provider-specific `_geo_query_address_<provider>` implementation. */
export type GeoAddressFormatter = (fields: GeoAddressFields) => string;

/**
 * The provider-specific formatters this package implements. Odoo dispatches
 * by `hasattr(self, '_geo_query_address_' + provider)` (:54-56); callers may
 * pass a wider table to add providers.
 */
export const GEO_QUERY_ADDRESS_FORMATTERS: Readonly<Record<string, GeoAddressFormatter>> = {
  googlemap: geoQueryAddressGoogleMap,
};

/**
 * `geo_query_address` (base_geocoder.py:42-59): a provider-specific formatter
 * when one exists for the technical name, the default join otherwise.
 */
export function geoQueryAddress(
  fields: GeoAddressFields = {},
  providerTechName?: string | null,
  formatters: Readonly<Record<string, GeoAddressFormatter>> = GEO_QUERY_ADDRESS_FORMATTERS,
): string {
  const formatter =
    providerTechName && Object.hasOwn(formatters, providerTechName)
      ? formatters[providerTechName]
      : undefined;
  return formatter ? formatter(fields) : geoQueryAddressDefault(fields);
}
