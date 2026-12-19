// Place details: request parameters, component normalization and the
// formatted street number decision.
// Source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// _perform_complete_place_search :142-191; the HTTP call and logging stay in the caller.

import { pickAddressComponentType, sortAddressComponents } from './google-fields';
import { PLACE_DETAILS_ROUTE, PlacesRequestError } from './google-places';
import { guessNumberFromInput } from './guess-number';
import { codePointLength } from './text';
import {
  translateGoogleToStandard,
  type AddressResolvers,
  type GoogleAddressComponent,
  type StandardAddress,
} from './translate';

/** Optional parameters of one details request (:142). */
export interface PlaceDetailsOptions {
  readonly apiKey?: string;
  readonly googlePlaceId?: string;
  readonly languageCode?: string;
  readonly sessionId?: string;
}

/** Query string of GET /details/json (:143-152). */
export interface PlaceDetailsParams {
  readonly key?: string;
  readonly place_id?: string;
  readonly fields: string;
  readonly language?: string;
  readonly sessiontoken?: string;
}

/** One raw Google address component; `types` is replaced by `type` later. */
export interface GoogleRawAddressComponent {
  readonly long_name: string;
  readonly short_name?: string;
  readonly types: readonly string[];
}

/** The `result` member of GET /details/json (:163-166). */
export interface GooglePlaceDetailsResult {
  readonly address_components: readonly GoogleRawAddressComponent[];
  readonly adr_address?: string | null;
}

/** The JSON body of GET /details/json, reduced to what is read. */
export interface GooglePlaceDetailsResponse {
  readonly error_message?: string;
  readonly result?: GooglePlaceDetailsResult;
}

/**
 * Build the request parameters (:143-152). `key`, `place_id` and `fields`
 * are always present, as in Odoo's dict; language and session are added when
 * truthy.
 */
export function buildPlaceDetailsParams(options: PlaceDetailsOptions = {}): PlaceDetailsParams {
  return {
    key: options.apiKey,
    place_id: options.googlePlaceId,
    fields: 'address_component,adr_address',
    ...(options.languageCode ? { language: options.languageCode } : {}),
    ...(options.sessionId ? { sessiontoken: options.sessionId } : {}),
  };
}

/**
 * Keep only the first known type of each component (:169-173). Odoo pops
 * `types` in place; this copies instead of mutating the response.
 */
export function normalizeAddressComponents(
  components: readonly GoogleRawAddressComponent[],
): GoogleAddressComponent[] {
  return components.map((component) => ({
    long_name: component.long_name,
    short_name: component.short_name ?? '',
    type: pickAddressComponentType(component.types),
  }));
}

/** The first comma-separated part of adr_address, the only one read at :183. */
export function firstAddressSegment(adrAddress: string): string {
  return adrAddress.split(',')[0];
}

/** f'{number} {street}'.strip() (:181, :184). */
export function formatStreetNumber(number: string, street?: string): string {
  return `${number} ${street ?? ''}`.trim();
}

/**
 * The abbreviation guard of :185-190: keep Google's formatted value when it
 * is at least as long as the one rebuilt from the parts, otherwise the rebuilt
 * one. Lengths are code-point lengths, like Python's len.
 */
export function chooseFormattedStreetNumber(
  formattedFromHtml: string,
  formattedManually: string,
): string {
  return codePointLength(formattedFromHtml) >= codePointLength(formattedManually)
    ? formattedFromHtml
    : formattedManually;
}

export interface PlaceDetailsNormalizeInput {
  readonly response: GooglePlaceDetailsResponse;
  /** The address the user typed, used when Google omits the house number (:180). */
  readonly sourceAddress: string;
  readonly resolve: AddressResolvers;
  /**
   * odoo.tools.html2plaintext. The HTML conversion is a generic Odoo tool,
   * not this addon's code, and is caller-supplied like the ORM searches; the
   * comma split it is applied to is firstAddressSegment.
   */
  readonly htmlToPlaintext: (html: string) => string;
}

/**
 * Port of the pure body of _perform_complete_place_search (:163-191).
 *
 * Missing `result`, `adr_address` or `address_components` yield null, Odoo's
 * `{'address': None}` (:166-167). Components are typed, sorted, translated,
 * then the street number is either guessed from the input (:179-181) or chosen
 * between Google's formatted HTML and the rebuilt value (:182-190).
 */
export function normalizePlaceDetails(input: PlaceDetailsNormalizeInput): StandardAddress | null {
  const result = input.response.result;
  if (!result || result.adr_address === undefined || !result.address_components) {
    return null;
  }
  const htmlAddress = result.adr_address ?? '';
  const components = sortAddressComponents(normalizeAddressComponents(result.address_components));
  const standardAddress = translateGoogleToStandard(components, input.resolve);

  if (!Object.hasOwn(standardAddress, 'number')) {
    const number = guessNumberFromInput(input.sourceAddress, standardAddress);
    standardAddress.number = number;
    standardAddress.formatted_street_number = formatStreetNumber(number, standardAddress.street);
  } else {
    const number = standardAddress.number ?? '';
    const formattedFromHtml = input.htmlToPlaintext(firstAddressSegment(htmlAddress));
    const formattedManually = formatStreetNumber(number, standardAddress.street);
    standardAddress.formatted_street_number = chooseFormattedStreetNumber(
      formattedFromHtml,
      formattedManually,
    );
  }
  return standardAddress;
}

export interface PlaceDetailsInput extends PlaceDetailsOptions {
  readonly sourceAddress: string;
  readonly resolve: AddressResolvers;
  readonly htmlToPlaintext: (html: string) => string;
}

export interface PlaceDetailsDeps {
  /** GET {endpoint}/details/json; wrap timeout/decoding failures in PlacesRequestError. */
  readonly callGoogleRoute: (
    route: string,
    params: PlaceDetailsParams,
  ) => Promise<GooglePlaceDetailsResponse>;
  /** Odoo's _logger.error calls (:157, :161). */
  readonly logError?: (error: unknown) => void;
}

/**
 * Port of _perform_complete_place_search (:142-191): the two caught error
 * kinds return null (Odoo's `{'address': None}`), otherwise the response is
 * normalized.
 */
export async function performPlaceDetails(
  input: PlaceDetailsInput,
  deps: PlaceDetailsDeps,
): Promise<StandardAddress | null> {
  let response: GooglePlaceDetailsResponse;
  try {
    response = await deps.callGoogleRoute(PLACE_DETAILS_ROUTE, buildPlaceDetailsParams(input));
  } catch (error) {
    if (!(error instanceof PlacesRequestError)) {
      throw error; // Odoo catches only (TimeoutError, ValueError).
    }
    deps.logError?.(error);
    return null;
  }
  if (response.error_message) {
    deps.logError?.(response.error_message);
  }
  return normalizePlaceDetails({
    response,
    sourceAddress: input.sourceAddress,
    resolve: input.resolve,
    htmlToPlaintext: input.htmlToPlaintext,
  });
}
