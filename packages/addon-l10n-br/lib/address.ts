// Pure port of the Brazilian address helpers.
//
// Sources: odoo-old/addons/l10n_br/models/res_partner.py,
// odoo-old/addons/l10n_br/models/res_country.py and
// odoo-old/addons/l10n_br/models/res_company.py (Odoo 20 @ 67611077d3ee).
// Recordsets, sudo, context and the portal/company models stay in the caller:
// these functions take country codes and plain sets.

/**
 * `res.country._get_cities_fields_to_fetch` (res_country.py:8-13): Brazil
 * adds the frontend zip ranges to the fields fetched with a city.
 */
export function citiesFieldsToFetch(
  countryCode: string | null,
  baseFields: readonly string[],
): string[] {
  return countryCode === 'BR' ? [...baseFields, 'l10n_br_zip_ranges'] : [...baseFields];
}

/**
 * `res.partner._get_portal_additional_identifiers_whitelist`
 * (res_partner.py:19-24): CPF (`BR_CN`) is writable from the portal only when
 * both the company's fiscal country and the address country are Brazil.
 */
export function portalAdditionalIdentifiersWhitelist(
  whitelist: ReadonlySet<string>,
  companyFiscalCountryCode: string | null,
  countryCode: string | null,
): Set<string> {
  const result = new Set(whitelist);
  if (companyFiscalCountryCode === 'BR' && countryCode === 'BR') {
    result.add('BR_CN');
  }
  return result;
}

/**
 * `res.partner._get_frontend_writable_fields` (res_partner.py:25-30): the
 * split street fields are writable from the frontend.
 */
export function frontendWritableFields(baseFields: ReadonlySet<string>): Set<string> {
  const result = new Set(baseFields);
  for (const field of ['street_number', 'street_name', 'street_number2']) {
    result.add(field);
  }
  return result;
}

/**
 * `res.partner._get_mandatory_address_fields` (res_partner.py:31-38): in
 * Brazil the split street, neighborhood and number are mandatory instead of
 * the single `street` field.
 *
 * Odoo removes `street` unconditionally and raises KeyError when the base set
 * does not contain it; that failure is preserved.
 */
export function mandatoryAddressFields(
  countryCode: string | null,
  baseFields: ReadonlySet<string>,
): Set<string> {
  const result = new Set(baseFields);
  if (countryCode === 'BR') {
    for (const field of ['street_name', 'street2', 'street_number']) {
      result.add(field);
    }
    if (!result.delete('street')) {
      throw new Error("'street' is not a mandatory address field");
    }
  }
  return result;
}

/**
 * `res.company._localization_use_documents` (res_company.py:13-16): the
 * Brazilian chart, a Brazilian fiscal country or the base decision.
 */
export function localizationUseDocuments(
  chartTemplate: string | null,
  fiscalCountryCode: string | null,
  base: boolean,
): boolean {
  return chartTemplate === 'br' || fiscalCountryCode === 'BR' || base;
}
