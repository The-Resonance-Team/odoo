import type { Domain } from './domain';

/** Zip handling of a country, as `res.country.zip_applicability`. */
export type ZipApplicability = 'required' | 'optional' | 'not_applicable' | string;

/** The `res.country` values the portal address helpers read. */
export interface CountryAddressInput {
  /** `res.country.code`. */
  readonly code?: string | null;
  /** `res.country.get_address_fields()`: the names inside `address_format`. */
  readonly addressFormatFields?: readonly string[] | null;
  /** Whether `state_ids` is non-empty. */
  readonly hasStates?: boolean;
  readonly stateRequired?: boolean;
  readonly zipApplicability?: ZipApplicability | null;
  /** `res.country.enforce_cities`. */
  readonly enforceCities?: boolean;
  /** `res.city.search_count([...], limit=1)` result, supplied by the caller. */
  readonly cityCount?: number;
  readonly vatLabel?: string | null;
  /** `env.company.country_id.vat_label`. */
  readonly companyCountryVatLabel?: string | null;
}

/** Countries where the frontend enforces a city choice (res_country.py:89). */
const CITY_CHOICE_COUNTRIES = new Set(['BR', 'CL', 'PE', 'CO', 'TW']);

/**
 * `_enforce_city_choice` (res_country.py:83-95): only for the five frontend
 * countries, only when `enforce_cities` is set and at least one `res.city`
 * exists. The search count is a caller input; the empty recordset check maps
 * to a null country.
 */
export function enforceCityChoice(country: CountryAddressInput | null | undefined): boolean {
  if (!country) return false;
  if (!CITY_CHOICE_COUNTRIES.has(country.code ?? '')) return false;
  return Boolean(country.enforceCities && (country.cityCount ?? 0) > 0);
}

/** `_get_partner_city_field` (res_country.py:77-81). */
export function getPartnerCityField(
  country: CountryAddressInput | null | undefined,
): 'city_id' | 'city' {
  return enforceCityChoice(country) ? 'city_id' : 'city';
}

/**
 * `_get_address_format_fields_mapping` (res_country.py:47-59): the
 * `address_format` keys that map to a different `res.partner` field, plus
 * `city` when the city choice is enforced.
 */
export function getAddressFormatFieldsMapping(
  country: CountryAddressInput | null | undefined,
): Record<string, string> {
  const mapping: Record<string, string> = {
    state_name: 'state_id',
    state_code: 'state_id',
    country_name: 'country_id',
  };
  if (enforceCityChoice(country)) mapping.city = 'city_id';
  return mapping;
}

/**
 * `_get_address_fields` (res_country.py:22-45): the partner fields of the
 * address format, with `state_id` added when the country has states and the
 * format has no state name/code, `zip` removed when not applicable, then
 * mapped through `getAddressFormatFieldsMapping`. Odoo's `list.remove('zip')`
 * raises when the format has no zip; this port throws the same `Error`.
 */
export function getAddressFields(country: CountryAddressInput | null | undefined): string[] {
  const fields =
    country?.addressFormatFields && country.addressFormatFields.length
      ? [...country.addressFormatFields]
      : ['street', 'zip', 'city'];

  if (!fields.includes('state_name') && !fields.includes('state_code') && country?.hasStates) {
    fields.push('state_id');
  }
  if (country?.zipApplicability === 'not_applicable') {
    const zipIndex = fields.indexOf('zip');
    if (zipIndex === -1) throw new Error("value 'zip' not in list");
    fields.splice(zipIndex, 1);
  }
  const mapping = getAddressFormatFieldsMapping(country);
  return fields.map((field) => mapping[field] ?? field);
}

/**
 * `_is_zip_before_city` (res_country.py:10-20): false without a country, for
 * a country where zip does not apply, when the address fields are empty or
 * have no zip. A missing city field compares against -1 and is therefore
 * false, like Odoo's `list.index` guard would not be reached.
 */
export function isZipBeforeCity(
  country: CountryAddressInput | null | undefined,
  defaultAddressFields: readonly string[] = [],
): boolean {
  if (!country || country.zipApplicability === 'not_applicable') return false;
  const addressFields =
    defaultAddressFields.length > 0 ? [...defaultAddressFields] : getAddressFields(country);
  if (!addressFields.length || !addressFields.includes('zip')) return false;
  return addressFields.indexOf('zip') < addressFields.indexOf(getPartnerCityField(country));
}

/** `_get_cities_fields_to_fetch` (res_country.py:74-75). */
export function getCitiesFieldsToFetch(): string[] {
  return ['id', 'name', 'zipcode', 'state_id'];
}

/**
 * `_get_cities_data` search domain (res_country.py:61-72): the country, and
 * when a state is given, that state or no state at all.
 */
export function getCitiesDomain(countryId: number, stateId?: number | false | null): Domain {
  const countryDomain: Domain = [['country_id', '=', countryId]];
  if (stateId) {
    return ['&', ...countryDomain, ['state_id', 'in', [stateId, false]]];
  }
  return countryDomain;
}

/**
 * `_get_vat_label` (res_country.py:97-98): the country label, then the company
 * country's label, then the translated `VAT` fallback (English source string).
 */
export function getVatLabel(country: CountryAddressInput | null | undefined): string {
  return country?.vatLabel || country?.companyCountryVatLabel || 'VAT';
}
