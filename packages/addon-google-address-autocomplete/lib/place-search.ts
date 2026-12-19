// Address proposal search: input threshold, request parameters and response
// normalization.
// Source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// _perform_place_search :97-140; the HTTP call and its logging stay in the caller.

import { DEFAULT_MINIMAL_PARTIAL_ADDRESS_SIZE } from './defaults';
import { PLACE_AUTOCOMPLETE_ROUTE, PlacesRequestError } from './google-places';
import { codePointLength } from './text';

/** Optional parameters of one autocomplete request (:97). */
export interface PlaceSearchOptions {
  readonly apiKey?: string;
  readonly sessionId?: string;
  readonly languageCode?: string;
  readonly countryCode?: string;
}

/** Query string of GET /autocomplete/json (:105-117). */
export interface PlaceSearchParams {
  readonly key?: string;
  readonly fields: string;
  readonly inputtype: string;
  readonly types: string;
  readonly input: string;
  readonly components?: string;
  readonly language?: string;
  readonly sessiontoken?: string;
}

/** One Google prediction, reduced to the two consumed fields. */
export interface GooglePlacePrediction {
  readonly description: string;
  readonly place_id: string;
}

/** The JSON body of GET /autocomplete/json, reduced to what is read. */
export interface GooglePlaceSearchResponse {
  readonly error_message?: string;
  readonly predictions?: readonly GooglePlacePrediction[];
}

/** One normalized suggestion, as the web widget consumes it. */
export interface PlaceSuggestion {
  readonly formatted_address: string;
  readonly google_place_id: string;
}

/** The controller's return value (:100-103, :134-140). */
export interface PlaceSearchResult {
  readonly results: readonly PlaceSuggestion[];
  readonly session_id?: string;
}

/**
 * The size guard of :98-99: Odoo searches only when
 * `len(partial_address) > minimal_input_size` (default 5). The widget applies
 * the same strict comparison with 5 at google_address_autocomplete.js:63.
 */
export function shouldSearchPartialAddress(
  partialAddress: string,
  minimalInputSize: number = DEFAULT_MINIMAL_PARTIAL_ADDRESS_SIZE,
): boolean {
  return codePointLength(partialAddress) > minimalInputSize;
}

/**
 * Build the request parameters (:105-117). `key` is always present because
 * Odoo's dict always has it; the optional ones are added only when truthy, in
 * Odoo's order.
 */
export function buildPlaceSearchParams(
  partialAddress: string,
  options: PlaceSearchOptions = {},
): PlaceSearchParams {
  return {
    key: options.apiKey,
    fields: 'formatted_address,name',
    inputtype: 'textquery',
    types: 'address',
    input: partialAddress,
    ...(options.countryCode ? { components: `country:${options.countryCode}` } : {}),
    ...(options.languageCode ? { language: options.languageCode } : {}),
    ...(options.sessionId ? { sessiontoken: options.sessionId } : {}),
  };
}

/**
 * Reduce Google predictions to the standard result shape (:131-139).
 * `error_message` is ignored here; Odoo only logs it (:128-129).
 */
export function normalizePlaceSearchResponse(
  response: GooglePlaceSearchResponse,
  sessionId?: string,
): PlaceSearchResult {
  const predictions = response.predictions ?? [];
  return {
    results: predictions.map((prediction) => ({
      formatted_address: prediction.description,
      google_place_id: prediction.place_id,
    })),
    session_id: sessionId,
  };
}

export interface PlaceSearchInput extends PlaceSearchOptions {
  readonly partialAddress: string;
  /** `google_address_autocomplete.minimal_partial_address_size`, default 5 (:98). */
  readonly minimalInputSize?: number;
}

export interface PlaceSearchDeps {
  /** GET {endpoint}/autocomplete/json; wrap timeout/decoding failures in PlacesRequestError. */
  readonly callGoogleRoute: (
    route: string,
    params: PlaceSearchParams,
  ) => Promise<GooglePlaceSearchResponse>;
  /** Odoo's _logger.error calls (:122, :129). */
  readonly logError?: (error: unknown) => void;
}

/**
 * Port of _perform_place_search (:97-140): short inputs and the two caught
 * error kinds return an empty result with the same session id; otherwise the
 * predictions are normalized.
 */
export async function performPlaceSearch(
  input: PlaceSearchInput,
  deps: PlaceSearchDeps,
): Promise<PlaceSearchResult> {
  const empty = (): PlaceSearchResult => ({ results: [], session_id: input.sessionId });
  if (!shouldSearchPartialAddress(input.partialAddress, input.minimalInputSize)) {
    return empty();
  }
  let response: GooglePlaceSearchResponse;
  try {
    response = await deps.callGoogleRoute(
      PLACE_AUTOCOMPLETE_ROUTE,
      buildPlaceSearchParams(input.partialAddress, input),
    );
  } catch (error) {
    if (!(error instanceof PlacesRequestError)) {
      throw error; // Odoo catches only (TimeoutError, ValueError).
    }
    deps.logError?.(error);
    return empty();
  }
  if (response.error_message) {
    deps.logError?.(response.error_message);
  }
  return normalizePlaceSearchResponse(response, input.sessionId);
}
