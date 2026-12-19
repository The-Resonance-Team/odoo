// HTTP request descriptors for the geolocation providers.
// Source: odoo-old/addons/base_geolocalize/models/base_geocoder.py
//   _call_openstreetmap         :83-105 (empty address :89-91, URL :94,
//                                          headers/params :96-97, delay :92)
//   _call_openstreetmap_reverse :107-141 (lat/lon guard :116-118, test guard
//                                          :119-120, delay :121, request
//                                          :124-130)
//   _call_googlemap             :143-180 (API key guard :148-153, URL :154,
//                                          params :155-157)
//   _call_googlemap_reverse     :182-208 (API key guard :187-189, params :191,
//                                          request :193-195)
// The requests themselves are not ported: each builder returns what to send,
// and the caller performs the HTTP call.

import { GeoLocalizationError } from './errors';

/** A GET request the caller performs. */
export interface GeoHttpRequest {
  readonly method: 'GET';
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly params: Readonly<Record<string, string>>;
  readonly timeoutSeconds?: number;
}

export const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';
export const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';
export const GOOGLE_MAPS_GEOCODE_URL = 'https://maps.googleapis.com/maps/api/geocode/json';
export const GEOLOCATION_USER_AGENT = 'Odoo (http://www.odoo.com/contactus)';

/**
 * Python's formatting of a float in an f-string or through `str()`, for the
 * coordinate values requests serializes (base_geocoder.py:191) and for the
 * reverse params (:128). Integer-valued floats keep the `.0` Python prints;
 * infinity and NaN use Python's spellings. Exponent formatting of very large
 * or very small magnitudes differs between Python and JavaScript (unknown).
 */
export function formatCoordinate(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  if (Number.isInteger(value)) return Object.is(value, -0) ? '-0.0' : `${value}.0`;
  return String(value);
}

/**
 * `time.sleep(15 if self.env.context.get('cron_id') else 1)`
 * (base_geocoder.py:92, :121): the caller decides whether to wait.
 */
export function openStreetMapDelaySeconds(cronId: unknown): number {
  return cronId ? 15 : 1;
}

/**
 * `_call_openstreetmap` (base_geocoder.py:89-97): an empty address is not
 * queried; otherwise a GET of the Nominatim search URL with the Odoo
 * User-Agent and `format=json&q=<addr>`.
 */
export function buildOpenStreetMapSearchRequest(
  addr: string | null | undefined,
): GeoHttpRequest | null {
  if (!addr) return null;
  return {
    method: 'GET',
    url: NOMINATIM_SEARCH_URL,
    headers: { 'User-Agent': GEOLOCATION_USER_AGENT },
    params: { format: 'json', q: addr },
  };
}

/**
 * `_call_openstreetmap_reverse` (base_geocoder.py:116-130): a missing or zero
 * latitude/longitude is not queried; otherwise a GET with `format=json`,
 * `lat`, `lon` and a 10 second timeout.
 */
export function buildOpenStreetMapReverseRequest(
  lat: number | null | undefined,
  lon: number | null | undefined,
): GeoHttpRequest | null {
  if (!lat || !lon) return null;
  return {
    method: 'GET',
    url: NOMINATIM_REVERSE_URL,
    headers: { 'User-Agent': GEOLOCATION_USER_AGENT },
    params: { format: 'json', lat: formatCoordinate(lat), lon: formatCoordinate(lon) },
    timeoutSeconds: 10,
  };
}

/**
 * `_call_openstreetmap_reverse` (base_geocoder.py:119-120): Odoo refuses the
 * Nominatim reverse call while tests are enabled.
 */
export function checkOpenStreetMapReverseAllowed(testEnabled: boolean, currentTest: boolean): void {
  if (testEnabled || currentTest) {
    throw new GeoLocalizationError(
      'osm-disabled-in-test',
      'OpenStreetMap calls disabled in testing environment.',
    );
  }
}

/** Extra options of `geo_find` passed to a provider call (base_geocoder.py:62). */
export interface GoogleMapSearchOptions {
  readonly forceCountry?: string | null;
}

/**
 * `_call_googlemap` (base_geocoder.py:148-157): the API key is required, and
 * a forced country becomes a `country:<name>` component. The request itself is
 * the caller's (`requests.get(url, params).json()`, :158-160).
 */
export function buildGoogleMapSearchRequest(
  addr: string,
  apikey: string | null | undefined,
  options: GoogleMapSearchOptions = {},
): GeoHttpRequest {
  if (!apikey) {
    throw new GeoLocalizationError(
      'missing-google-api-key',
      'API key for GeoCoding (Places) required.\nVisit https://developers.google.com/maps/documentation/geocoding/get-api-key for more information.',
    );
  }
  const params: Record<string, string> = { sensor: 'false', address: addr, key: apikey };
  if (options.forceCountry) {
    params.components = `country:${options.forceCountry}`;
  }
  return {
    method: 'GET',
    url: GOOGLE_MAPS_GEOCODE_URL,
    headers: {},
    params,
  };
}

/**
 * `_call_googlemap_reverse` (base_geocoder.py:187-195): without an API key
 * nothing is queried; otherwise `latlng=<lat>,<lon>&key=<apikey>` with a 10
 * second timeout.
 */
export function buildGoogleMapReverseRequest(
  latitude: number,
  longitude: number,
  apikey: string | null | undefined,
): GeoHttpRequest | null {
  if (!apikey) return null;
  return {
    method: 'GET',
    url: GOOGLE_MAPS_GEOCODE_URL,
    headers: {},
    params: { latlng: `${formatCoordinate(latitude)},${formatCoordinate(longitude)}`, key: apikey },
    timeoutSeconds: 10,
  };
}
