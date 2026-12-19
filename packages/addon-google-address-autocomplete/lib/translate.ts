// Google address components -> standard address fields.
// Source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// _translate_google_to_standard :44-81.
// The res.country / res.country.state / res.city searches are caller-supplied
// resolvers (see AddressResolvers) so this module stays free of the ORM.

import { getStandardFields } from './google-fields';

/** [id, display name], the pair the web widget reads as value[0] / value[1]. */
export type RecordRef = readonly [id: bigint, name: string];

/** One Google address component after `type` has been selected (:169-173). */
export interface GoogleAddressComponent {
  readonly long_name: string;
  readonly short_name: string;
  readonly type: string;
}

/** Arguments of the `res.country.state` search (:62-69). */
export interface CountryStateQuery {
  /** `standard_data['country'][0]`; null stands for Odoo's False. */
  readonly countryId: bigint | null;
  /** `google_field['short_name'].upper()`. */
  readonly code: string;
  /** `google_field['long_name']`, matched with `ilike`. */
  readonly name: string;
}

/** A `res.city` match; `state` is the city's state pair when it has one. */
export interface CityRef {
  readonly id: bigint;
  readonly name: string;
  readonly state?: RecordRef | null;
}

/**
 * The ORM searches of :54, :62-69 and :77, supplied by the caller.
 * Each must reproduce the corresponding Odoo search exactly.
 */
export interface AddressResolvers {
  /** `res.country.search([('code', '=', code.upper())], limit=1)`, first match or null. */
  findCountryByCode(code: string): RecordRef | null;
  /** All matches of the state domain; Odoo assigns only when exactly one is found (:70). */
  findCountryStates(query: CountryStateQuery): readonly RecordRef[];
  /** `res.partner._get_res_city_by_name(name, countryId)`: first match or null. */
  findCityByName(name: string | undefined, countryId: bigint | null): CityRef | null;
}

/** One translated value: a text field, a [id, name] pair, or no value. */
export type StandardAddressValue = string | RecordRef | null | undefined;

/**
 * The `standard_data` dict of :45-81. It is an open record because the same
 * shape also carries the widget's extra keys (formatted_street_number).
 */
export interface StandardAddress {
  [field: string]: StandardAddressValue;
  country?: RecordRef | null;
  state?: RecordRef;
  city_id?: RecordRef;
  number?: string;
  city?: string;
  street?: string;
  street2?: string;
  zip?: string;
  formatted_street_number?: string;
}

function recordRefId(ref: StandardAddressValue): bigint | null {
  return Array.isArray(ref) ? ref[0] : null;
}

/**
 * Port of _translate_google_to_standard (:44-81).
 *
 * Iterates the sorted components and fills each mapped standard field once:
 * the first occurrence wins (:51). The country search (:54) always assigns the
 * key, even when it finds nothing, which is why a state is only looked up when
 * the country key is present (:57) and the state search is limited to one match
 * (:70). A resolved city adds `city_id` and derives the state when missing
 * (:77-80).
 */
export function translateGoogleToStandard(
  googleFields: readonly GoogleAddressComponent[],
  resolve: AddressResolvers,
): StandardAddress {
  const standardData: StandardAddress = {};

  for (const googleField of googleFields) {
    for (const fieldStandard of getStandardFields(googleField.type)) {
      if (Object.hasOwn(standardData, fieldStandard)) {
        continue; // if a value is already assigned, do not overwrite it.
      }
      if (fieldStandard === 'country') {
        standardData.country = resolve.findCountryByCode(googleField.short_name.toUpperCase());
      } else if (fieldStandard === 'state') {
        if (!Object.hasOwn(standardData, 'country')) {
          continue; // "Cannot assign state before country"; the warning is the caller's.
        }
        const states = resolve.findCountryStates({
          countryId: recordRefId(standardData.country),
          code: googleField.short_name.toUpperCase(),
          name: googleField.long_name,
        });
        if (states.length === 1) {
          standardData.state = states[0];
        }
      } else {
        standardData[fieldStandard] = googleField.long_name;
      }
    }
  }

  const cityName = typeof standardData.city === 'string' ? standardData.city : undefined;
  const city = resolve.findCityByName(cityName, recordRefId(standardData.country));
  if (city) {
    standardData.city_id = [city.id, city.name];
    if (!standardData.state && city.state) {
      standardData.state = city.state; // Derive state from city if missing
    }
  }
  return standardData;
}
