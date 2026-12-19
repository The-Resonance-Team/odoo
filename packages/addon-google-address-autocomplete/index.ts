/**
 * Public entry point: pure ports of Odoo 20 google_address_autocomplete
 * behavior (Google address component translation, house-number guessing,
 * Places search and details request parameters plus response normalization,
 * the partner form update plan and the Places session token lifecycle).
 * Implementation lives in lib/ and is private (packages/README.md). The
 * network calls, ORM searches, controllers, views, assets and settings are
 * not ported; docs/diff/google-address-autocomplete.md maps every method to
 * ported, gap or out of scope.
 */

export { DEFAULT_MINIMAL_PARTIAL_ADDRESS_SIZE } from './lib/defaults';

export {
  FIELDS_MAPPING,
  FIELDS_PRIORITY,
  UNKNOWN_FIELD_PRIORITY,
  addressComponentPriority,
  getStandardFields,
  pickAddressComponentType,
  sortAddressComponents,
} from './lib/google-fields';

export {
  GOOGLE_PLACES_ENDPOINT,
  GOOGLE_PLACES_TIMEOUT_SECONDS,
  PLACE_AUTOCOMPLETE_ROUTE,
  PLACE_DETAILS_ROUTE,
  PlacesRequestError,
  buildGooglePlacesUrl,
} from './lib/google-places';
export type { PlacesRequestErrorKind } from './lib/google-places';

export { codePointLength, removeEvery } from './lib/text';

export { translateGoogleToStandard } from './lib/translate';
export type {
  AddressResolvers,
  CityRef,
  CountryStateQuery,
  GoogleAddressComponent,
  RecordRef,
  StandardAddress,
  StandardAddressValue,
} from './lib/translate';

export { guessNumberFromInput } from './lib/guess-number';
export type { AddressPartsForGuess } from './lib/guess-number';

export {
  buildPlaceSearchParams,
  normalizePlaceSearchResponse,
  performPlaceSearch,
  shouldSearchPartialAddress,
} from './lib/place-search';
export type {
  GooglePlacePrediction,
  GooglePlaceSearchResponse,
  PlaceSearchDeps,
  PlaceSearchInput,
  PlaceSearchOptions,
  PlaceSearchParams,
  PlaceSearchResult,
  PlaceSuggestion,
} from './lib/place-search';

export {
  buildPlaceDetailsParams,
  chooseFormattedStreetNumber,
  firstAddressSegment,
  formatStreetNumber,
  normalizeAddressComponents,
  normalizePlaceDetails,
  performPlaceDetails,
} from './lib/place-details';
export type {
  GooglePlaceDetailsResponse,
  GooglePlaceDetailsResult,
  GoogleRawAddressComponent,
  PlaceDetailsDeps,
  PlaceDetailsInput,
  PlaceDetailsNormalizeInput,
  PlaceDetailsOptions,
  PlaceDetailsParams,
} from './lib/place-details';

export {
  ADDRESS_FIELD_TO_DETAIL,
  STANDARD_ADDRESS_FIELDS,
  extractAddressFieldMap,
  planAddressFieldUpdate,
} from './lib/partner-update';
export type {
  AddressFieldInfo,
  AddressUpdateInput,
  StandardAddressField,
} from './lib/partner-update';

export {
  ADDRESS_DETAILS_ROUTE,
  ADDRESS_PROPOSITIONS_ROUTE,
  createPlacesSession,
  generateSessionToken,
} from './lib/places-session';
export type { PlacesSession, PlacesSessionDeps, PlacesSessionParams } from './lib/places-session';
