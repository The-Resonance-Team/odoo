// Provider dispatch of `geo_find`.
// Source: odoo-old/addons/base_geolocalize/models/base_geocoder.py
//   geo_find :61-81
// The provider call itself is caller-supplied: this package provides the
// request builders (requests.ts) and response parsers (responses.ts), not the
// HTTP transport.

import { GeoLocalizationError } from './errors';
import type { Coordinate } from './responses';

/** The keyword options `geo_find` forwards to a provider call (base_geocoder.py:62). */
export interface GeoFindOptions {
  readonly forceCountry?: string | null;
}

/** One `_call_<provider>` implementation. */
export type GeoProviderCall = (addr: string, options: GeoFindOptions) => Coordinate | null;

/** The `_call_<provider>` implementations available to `geoFind`. */
export type GeoProviderCalls = Readonly<Record<string, GeoProviderCall>>;

/**
 * `geo_find` (base_geocoder.py:61-81): dispatch to the call named after the
 * provider; an unimplemented provider raises the `UserError`, a
 * `GeoLocalizationError` from the call is re-raised, any other failure is
 * swallowed as no result.
 */
export function geoFind(
  addr: string,
  providerTechName: string | null | undefined,
  calls: GeoProviderCalls,
  options: GeoFindOptions = {},
): Coordinate | null {
  const call =
    providerTechName && Object.hasOwn(calls, providerTechName)
      ? calls[providerTechName]
      : undefined;
  if (!call) {
    throw new GeoLocalizationError(
      'provider-not-implemented',
      `Provider ${providerTechName ?? 'False'} is not implemented for geolocation service.`,
    );
  }
  try {
    return call(addr, options);
  } catch (error) {
    if (error instanceof GeoLocalizationError) throw error;
    return null;
  }
}
