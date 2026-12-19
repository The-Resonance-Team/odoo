// The `UserError` Odoo raises from the geolocation helpers, as a typed error.
// Source: odoo-old/addons/base_geolocalize/models/base_geocoder.py
//   geo_find                   :61-81  (unimplemented provider, UserError re-raise)
//   _call_openstreetmap_reverse :119-120 (calls disabled in a test environment)
//   _call_googlemap            :148-153 (missing API key), :167-175 (non-OK status)
//   _raise_query_error         :229-230 (transport or decode failure)
// The message is the English source text; callers translate it.

export type GeoLocalizationErrorCode =
  | 'provider-not-implemented'
  | 'query-error'
  | 'missing-google-api-key'
  | 'google-status'
  | 'osm-disabled-in-test';

export class GeoLocalizationError extends Error {
  readonly code: GeoLocalizationErrorCode;

  constructor(code: GeoLocalizationErrorCode, message: string) {
    super(message);
    this.name = 'GeoLocalizationError';
    this.code = code;
  }
}

/** Python's `str(exception)` for the `%s` of `_raise_query_error` (:229-230). */
export function geoErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * `_raise_query_error` (base_geocoder.py:229-230): the transport failure is
 * wrapped in a `UserError` reading `Error with geolocation server: <error>`.
 */
export function raiseQueryError(error: unknown): never {
  throw new GeoLocalizationError(
    'query-error',
    `Error with geolocation server: ${geoErrorMessage(error)}`,
  );
}
