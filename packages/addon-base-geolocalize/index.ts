// Public entry point: pure ports of Odoo 20 base_geolocalize behavior.
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// transport, the ORM computes and writes, the bus notification, the cron and
// the views are not ported; docs/diff/base-geolocalize.md maps every method to
// ported, gap or out of scope.

export type { GeoLocalizationErrorCode } from './lib/errors';
export { GeoLocalizationError, geoErrorMessage, raiseQueryError } from './lib/errors';

export type { GeoProvider, ProviderConfigWrite } from './lib/provider';
export {
  DEFAULT_GEO_PROVIDERS,
  GEO_PROVIDER_PARAM,
  GOOGLE_MAP_API_KEY_PARAM,
  getGeoProvider,
  getGoogleMapApiKey,
  planProviderConfigWrite,
} from './lib/provider';

export type { GeoAddressFields, GeoAddressFormatter } from './lib/address';
export {
  GEO_QUERY_ADDRESS_FORMATTERS,
  geoQueryAddress,
  geoQueryAddressDefault,
  geoQueryAddressGoogleMap,
} from './lib/address';

export type { GeoHttpRequest, GoogleMapSearchOptions } from './lib/requests';
export {
  GEOLOCATION_USER_AGENT,
  GOOGLE_MAPS_GEOCODE_URL,
  NOMINATIM_REVERSE_URL,
  NOMINATIM_SEARCH_URL,
  buildGoogleMapReverseRequest,
  buildGoogleMapSearchRequest,
  buildOpenStreetMapReverseRequest,
  buildOpenStreetMapSearchRequest,
  checkOpenStreetMapReverseAllowed,
  formatCoordinate,
  openStreetMapDelaySeconds,
} from './lib/requests';

export type {
  Coordinate,
  GoogleAddressComponent,
  GoogleMapSearchOutcome,
  NominatimAddress,
} from './lib/responses';
export {
  googleMapStatusError,
  parseGoogleMapReverseResponse,
  parseGoogleMapSearchResponse,
  parseOpenStreetMapReverseResponse,
  parseOpenStreetMapSearchResponse,
} from './lib/responses';

export type { GeoIpLocation, LocalisationInput, LocalisationValues } from './lib/localisation';
export { formatLocalisation, getLocalisation, resolveLocalisationValues } from './lib/localisation';

export type {
  GeoLocalizeContext,
  GeoLocalizeNotification,
  GeoLocalizeQueryPlan,
  PartnerAddress,
  PartnerGeoRecord,
  PartnerGeoWrite,
  RegeolocalizeWriteInput,
} from './lib/partner';
export {
  buildGeoLocalizeNotification,
  computeShouldBeGeolocalized,
  cronProgressRemaining,
  geoAddressFromPartner,
  isGeolocalized,
  isGeolocalizedWithFlag,
  planGeoLocalizeQueries,
  planPartnerGeoLocalizeWrite,
  selectGeoLocalizeResult,
  shouldNotifyGeoLocalizeFailure,
  shouldSkipGeoLocalize,
  shouldTriggerRegeolocalizeOnWrite,
} from './lib/partner';

export type { GeoFindOptions, GeoProviderCall, GeoProviderCalls } from './lib/geocoder';
export { geoFind } from './lib/geocoder';
