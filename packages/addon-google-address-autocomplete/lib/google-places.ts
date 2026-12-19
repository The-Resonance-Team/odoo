// Google Places HTTP boundary constants and the error kinds the controller
// ignores.
// Source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// GOOGLE_PLACES_ENDPOINT :38, TIMEOUT :39, the caught errors :119-126 and :154-158.

/** Google Places base endpoint (:38); the network call itself is the caller's. */
export const GOOGLE_PLACES_ENDPOINT = 'https://maps.googleapis.com/maps/api/place';

/** Request timeout in seconds (:39). */
export const GOOGLE_PLACES_TIMEOUT_SECONDS = 2.5;

/** Autocomplete route appended to the endpoint (:120). */
export const PLACE_AUTOCOMPLETE_ROUTE = '/autocomplete/json';

/** Place details route appended to the endpoint (:155). */
export const PLACE_DETAILS_ROUTE = '/details/json';

/** The two error kinds Odoo catches: `TimeoutError` and `ValueError`. */
export type PlacesRequestErrorKind = 'timeout' | 'value';

/**
 * The port of the caught `(TimeoutError, ValueError)`: a caller wrapping the
 * HTTP, timeout or JSON decoding failure in this error gets Odoo's empty
 * result instead of a propagated exception. Any other error still propagates.
 */
export class PlacesRequestError extends Error {
  readonly kind: PlacesRequestErrorKind;

  constructor(kind: PlacesRequestErrorKind, message: string) {
    super(message);
    this.name = 'PlacesRequestError';
    this.kind = kind;
  }
}

/** Full URL of one Google Places route (:194). */
export function buildGooglePlacesUrl(route: string): string {
  return `${GOOGLE_PLACES_ENDPOINT}${route}`;
}
