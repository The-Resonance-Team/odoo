// Reverse geocoding merge and the displayed localisation string.
// Source: odoo-old/addons/base_geolocalize/models/base_geocoder.py
//   _get_localisation :232-266
// The request geoip values are request-local in Odoo (`request.geoip`); here
// they are inputs. The provider calls are caller-supplied (see requests.ts and
// responses.ts), and the `res.country` search by code is a resolver callback.

import type { GoogleAddressComponent, NominatimAddress } from './responses';

/** `request.geoip.city.name` / `request.geoip.country_code` (:233-234). */
export interface GeoIpLocation {
  readonly city?: string | null;
  readonly countryCode?: string | null;
}

/** Everything `_get_localisation` reads. */
export interface LocalisationInput {
  readonly geoip: GeoIpLocation;
  /** `_call_googlemap_reverse` components, already parsed. */
  readonly googleComponents?: readonly GoogleAddressComponent[] | null;
  /** `_call_openstreetmap_reverse` address, already parsed. */
  readonly osmAddress?: NominatimAddress | null;
  /** `res.country.search([('code', '=', code)], limit=1).name`, or null. */
  readonly countryNameByCode: (code: string) => string | null | undefined;
}

/** The merged fields before the country lookup and formatting. */
export interface LocalisationValues {
  readonly city: string | null;
  readonly countryCode: string | null;
  readonly postcode: string | null;
}

/** Python's `a or b or c` for strings (an empty string is falsy). */
function firstTruthy(...values: readonly (string | undefined)[]): string | null {
  return values.find((value) => Boolean(value)) ?? null;
}

/**
 * The merge of `_get_localisation` (base_geocoder.py:233-256): the geoip
 * city/country as the starting point, Google components overriding them (the
 * last matching component wins), and the OpenStreetMap address filling in
 * only when the city AND the country code are not both known.
 */
export function resolveLocalisationValues(input: LocalisationInput): LocalisationValues {
  let city = input.geoip.city ?? null;
  let countryCode = input.geoip.countryCode ?? null;
  let postcode: string | null = null;

  const components = input.googleComponents;
  if (components && components.length > 0) {
    for (const component of components) {
      const types = component.types ?? [];
      if (types.includes('locality') || types.includes('sublocality')) {
        city = component.long_name ?? null;
      } else if (types.includes('country')) {
        countryCode = component.short_name ?? null;
      } else if (types.includes('postal_code')) {
        postcode = component.long_name ?? null;
      }
    }
  }

  if (!(city && countryCode)) {
    const address = input.osmAddress;
    if (address) {
      countryCode = address.country_code ?? null;
      city = firstTruthy(address.city_district, address.town, address.village, address.city);
      postcode = address.postcode ?? null;
    }
  }

  return { city, countryCode, postcode };
}

/**
 * The display string of `_get_localisation` (base_geocoder.py:260-266):
 * "<postcode> <city>, <country>", each part omitted when empty, or
 * "Unknown". The caller translates the "Unknown" text.
 */
export function formatLocalisation(
  values: LocalisationValues,
  countryName: string | null | undefined,
): string {
  let res = values.postcode ?? '';
  if (values.city) {
    res = res ? `${res} ${values.city}` : values.city;
  }
  if (countryName) {
    res = res ? `${res}, ${countryName}` : countryName;
  }
  return res || 'Unknown';
}

/**
 * `_get_localisation` (base_geocoder.py:232-266) end to end: merge, look the
 * country name up by its upper-cased code, format.
 */
export function getLocalisation(input: LocalisationInput): string {
  const values = resolveLocalisationValues(input);
  const countryName = values.countryCode
    ? (input.countryNameByCode(values.countryCode.toUpperCase()) ?? null)
    : null;
  return formatLocalisation(values, countryName);
}
