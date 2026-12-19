// Provider records, configuration keys and the provider selection.
// Source: odoo-old/addons/base_geolocalize
//   models/base_geocoder.py
//     get_google_map_api_key :13-14
//     BaseGeo_Provider       :17-22
//     _get_provider          :33-40
//   models/res_config_settings.py
//     geoloc_provider_id, geoloc_provider_googlemap_key :10-21
//     set_values                                        :23-27
//   data/data.xml :1-12 (the two provider records)
// The ir.config_parameter reads/writes and the browse/search stay in the
// caller; this module only decides which provider wins and what to write.

/** `base_geolocalize.geo_provider` (res_config_settings.py:13, base_geocoder.py:35). */
export const GEO_PROVIDER_PARAM = 'base_geolocalize.geo_provider';

/** `base_geolocalize.google_map_api_key` (base_geocoder.py:14, res_config_settings.py:19). */
export const GOOGLE_MAP_API_KEY_PARAM = 'base_geolocalize.google_map_api_key';

/** One `base.geo_provider` record (base_geocoder.py:17-22). */
export interface GeoProvider {
  /** The database id stored in the parameter; absent for the data-file defaults. */
  readonly id?: number;
  readonly techName: string;
  readonly name: string;
}

/**
 * The two records of data/data.xml:1-12, in their creation order. Odoo's
 * `search([], limit=1)` has no explicit order, so the first created (Open
 * Street Map) is the fallback provider.
 */
export const DEFAULT_GEO_PROVIDERS: readonly GeoProvider[] = [
  { techName: 'openstreetmap', name: 'Open Street Map' },
  { techName: 'googlemap', name: 'Google Place Map' },
];

/**
 * `_get_provider` (base_geocoder.py:33-40): the provider whose id is the
 * configured integer, otherwise the first provider. Odoo browses by id and
 * checks `exists()`; here the caller supplies the known provider records.
 * A missing or empty provider list yields null (Odoo's empty recordset, whose
 * `tech_name` is False).
 */
export function getGeoProvider(
  configProviderId: number | null | undefined,
  providers: readonly GeoProvider[] = DEFAULT_GEO_PROVIDERS,
): GeoProvider | null {
  const configured = configProviderId
    ? providers.find((provider) => provider.id === configProviderId)
    : undefined;
  return configured ?? providers[0] ?? null;
}

/**
 * `get_google_map_api_key` (base_geocoder.py:13-14): the configured string,
 * or null when unset or empty (Odoo's `if not apikey`).
 */
export function getGoogleMapApiKey(configValue: string | null | undefined): string | null {
  return configValue || null;
}

/** A planned `ir.config_parameter` write. */
export interface ProviderConfigWrite {
  readonly key: string;
  readonly value: number | null;
}

/**
 * `set_values` (res_config_settings.py:23-27): when no provider is selected,
 * write the parameter as an empty integer so the default displays next time.
 * Odoo's `set_int(key, None)` stores an empty value; a selected provider is
 * already written by the field's `config_parameter`.
 */
export function planProviderConfigWrite(
  providerId: number | null | undefined,
): ProviderConfigWrite | null {
  return providerId ? null : { key: GEO_PROVIDER_PARAM, value: null };
}
