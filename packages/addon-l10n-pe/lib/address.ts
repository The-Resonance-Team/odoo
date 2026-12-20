// Pure port of the Peru address decisions of l10n_pe.
//
// Source: odoo-old/addons/l10n_pe/models/res_partner.py:18-21,67-92,
// addons/l10n_pe/models/res_country.py:9-13,
// addons/l10n_pe/models/res_city.py:5-9,
// addons/l10n_pe/models/res_city_district.py:5-14,
// addons/l10n_pe/controllers/portal.py:10-38 and
// addons/l10n_pe/data/res_country_data.xml (Odoo 20 @ 67611077d3ee).
// Many2one writes, related fields and view rendering stay in the caller.

import type { PeDomainLeaf } from './domain';

export const PE_COUNTRY_CODE = 'PE';

/** `res.city.l10n_pe_code` (res_city.py:8-9). */
export const PE_CITY_CODE_FIELD = 'l10n_pe_code';
/** `l10n_pe.res.city.district` (res_city_district.py:5-14). */
export const PE_DISTRICT_MODEL = 'l10n_pe.res.city.district';
export const PE_DISTRICT_ORDER = 'name';

/** base.pe `enforce_cities` and `address_format` (res_country_data.xml:44-46). */
export const PE_ENFORCE_CITIES = true;
export const PE_ADDRESS_FORMAT =
  '%(street)s\n%(l10n_pe_district_name)s\n%(zip)s%(city)s\n%(state_name)s\n%(country_name)s';

/**
 * `res.country._get_address_format_fields_mapping` (res_country.py:9-13):
 * the district display name is rendered from the district record.
 */
export function peAddressFormatFieldMapping(
  base: Readonly<Record<string, string>>,
): Record<string, string> {
  return { ...base, l10n_pe_district_name: 'l10n_pe_district' };
}

/** `_formatting_address_fields` (res_partner.py:77-80): base fields plus the district name. */
export function peFormattingAddressFields(base: readonly string[]): string[] {
  return [...base, 'l10n_pe_district_name'];
}

/** `_get_frontend_writable_fields` (res_partner.py:82-86). */
export function peFrontendWritableFields(base: Iterable<string>): Set<string> {
  const fields = new Set(base);
  fields.add('l10n_pe_district');
  return fields;
}

/**
 * `_get_mandatory_address_fields` (res_partner.py:88-92): the district is
 * required only when both the company and the address country are PE.
 */
export function peMandatoryAddressFields(
  base: Iterable<string>,
  input: { readonly companyCountryCode: string | null; readonly addressCountryCode: string | null },
): Set<string> {
  const fields = new Set(base);
  if (input.companyCountryCode === 'PE' && input.addressCountryCode === 'PE') {
    fields.add('l10n_pe_district');
  }
  return fields;
}

/**
 * `_onchange_l10n_pe_district` (res_partner.py:67-70): choosing a district
 * sets the city to the district's city (even when that city is empty). Null
 * when no district is set.
 */
export function onchangePeDistrict(input: {
  readonly districtId: number | null;
  readonly districtCityId: number | null;
}): { readonly cityId: number | null } | null {
  return input.districtId === null ? null : { cityId: input.districtCityId };
}

/**
 * `_onchange_l10n_pe_city_id` (res_partner.py:72-75): changing the city
 * clears a district that belongs to another city.
 */
export function onchangePeCity(input: {
  readonly cityId: number | null;
  readonly districtCityId: number | null;
}): { readonly districtId: null } | null {
  if (
    input.cityId !== null &&
    input.districtCityId !== null &&
    input.districtCityId !== input.cityId
  ) {
    return { districtId: null };
  }
  return null;
}

/**
 * `_prepare_address_form_values` / `city_infos` (controllers/portal.py:10-19,34-38):
 * the districts offered for a city, or every district when no city is set.
 */
export function pePortalCityDistricts(cityId: number | null): {
  readonly domain: readonly PeDomainLeaf[];
  readonly fields: readonly string[];
} {
  return {
    domain: cityId === null ? [] : [['city_id', '=', cityId]],
    fields: ['id', 'name', 'code'],
  };
}

/**
 * Portal `_get_mandatory_address_fields` (controllers/portal.py:21-25): adds
 * the district for a PE address of a Peru company. `_is_peru_company` is
 * called there but not defined anywhere in the pinned sources, so its rule is
 * an input (isPeruCompany) rather than an invented predicate.
 */
export function pePortalMandatoryAddressFields(
  base: Iterable<string>,
  input: { readonly isPeruCompany: boolean; readonly addressCountryCode: string | null },
): Set<string> {
  const fields = new Set(base);
  if (input.isPeruCompany && input.addressCountryCode === 'PE') fields.add('l10n_pe_district');
  return fields;
}
