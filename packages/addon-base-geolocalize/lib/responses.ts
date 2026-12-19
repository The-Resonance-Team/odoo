// Parsing and validation of the provider responses.
// Source: odoo-old/addons/base_geolocalize/models/base_geocoder.py
//   _call_openstreetmap        :104-105
//   _call_openstreetmap_reverse :138-141
//   _call_googlemap            :164-180
//   _call_googlemap_reverse    :200-208
// Odoo lets a malformed answer bubble to `geo_find`'s generic handler
// (:78-80), which returns None; these parsers return null for the same cases.

/** Odoo's `(latitude, longitude)` tuple. */
export type Coordinate = readonly [latitude: number, longitude: number];

/** The address fields of a Nominatim result (base_geocoder.py:253-256). */
export interface NominatimAddress {
  readonly country_code?: string;
  readonly city_district?: string;
  readonly town?: string;
  readonly village?: string;
  readonly city?: string;
  readonly postcode?: string;
}

/** The Google address component fields Odoo reads (base_geocoder.py:239-246). */
export interface GoogleAddressComponent {
  readonly long_name?: string;
  readonly short_name?: string;
  readonly types?: readonly string[];
}

/** The branches of `_call_googlemap` (base_geocoder.py:164-180). */
export type GoogleMapSearchOutcome =
  | { readonly kind: 'coordinates'; readonly coordinate: Coordinate }
  | { readonly kind: 'not-found' }
  | { readonly kind: 'provider-error'; readonly status: string; readonly message: string }
  | { readonly kind: 'unexpected' };

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asArray(value: unknown): readonly unknown[] | null {
  return Array.isArray(value) ? value : null;
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/** Python's `float(value)` for the JSON scalars a coordinate can hold. */
function toFloat(value: unknown): number | null {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

/** Python's `str()` of the values interpolated into an Odoo message. */
function pythonString(value: unknown): string {
  return value === null || value === undefined ? 'None' : String(value);
}

/**
 * `_call_googlemap` error message (base_geocoder.py:170-174), for a status
 * other than OK or ZERO_RESULTS.
 */
export function googleMapStatusError(errorMessage: unknown): string {
  return `Unable to geolocate, received the error:\n${pythonString(errorMessage)}\n\nGoogle made this a paid feature.\nYou should first enable billing on your Google account.\nThen, go to Developer Console, and enable the APIs:\nGeocoding, Maps Static, Maps Javascript.\n`;
}

/**
 * `_call_openstreetmap` (base_geocoder.py:104-105): the first result's
 * `lat`/`lon` as floats, or null when the list or the fields are missing.
 */
export function parseOpenStreetMapSearchResponse(json: unknown): Coordinate | null {
  const results = asArray(json);
  const first = asRecord(results?.[0]);
  if (!first) return null;
  const lat = toFloat(first.lat);
  const lon = toFloat(first.lon);
  return lat === null || lon === null ? null : [lat, lon];
}

/**
 * `_call_googlemap` (base_geocoder.py:164-180): ZERO_RESULTS is not found, any
 * other non-OK status is a provider error, OK reads the first result's
 * geometry location, and a missing or unparsable value is unexpected (Odoo
 * returns None through `geo_find`).
 */
export function parseGoogleMapSearchResponse(json: unknown): GoogleMapSearchOutcome {
  const result = asRecord(json);
  const status = result?.status;
  if (status === undefined) return { kind: 'unexpected' };
  if (status === 'ZERO_RESULTS') return { kind: 'not-found' };
  if (status !== 'OK') {
    return {
      kind: 'provider-error',
      status: pythonString(status),
      message: googleMapStatusError(result?.error_message),
    };
  }
  const results = asArray(result?.results);
  const geometry = asRecord(asRecord(results?.[0])?.geometry);
  const location = asRecord(geometry?.location);
  const lat = toFloat(location?.lat);
  const lng = toFloat(location?.lng);
  return lat === null || lng === null
    ? { kind: 'unexpected' }
    : { kind: 'coordinates', coordinate: [lat, lng] };
}

/**
 * `_call_googlemap_reverse` (base_geocoder.py:200-208): the first result's
 * address components when the status is OK, null otherwise. The components
 * are normalized to the three fields Odoo reads (`types`, `long_name`,
 * `short_name`).
 */
export function parseGoogleMapReverseResponse(
  json: unknown,
): readonly GoogleAddressComponent[] | null {
  const result = asRecord(json);
  if (result?.status !== 'OK') return null;
  const results = asArray(result.results);
  const components = asArray(asRecord(results?.[0])?.address_components);
  if (!components) return null;
  return components.map((component) => {
    const record = asRecord(component);
    return {
      types: asArray(record?.types)?.filter((type): type is string => typeof type === 'string'),
      long_name: asString(record?.long_name),
      short_name: asString(record?.short_name),
    };
  });
}

/**
 * `_call_openstreetmap_reverse` (base_geocoder.py:138-141) read by
 * `_get_localisation` (:253-256): the `address` object of the Nominatim
 * answer, or null when there is none.
 */
export function parseOpenStreetMapReverseResponse(json: unknown): NominatimAddress | null {
  const address = asRecord(asRecord(json)?.address);
  if (!address) return null;
  return {
    country_code: asString(address.country_code),
    city_district: asString(address.city_district),
    town: asString(address.town),
    village: asString(address.village),
    city: asString(address.city),
    postcode: asString(address.postcode),
  };
}
