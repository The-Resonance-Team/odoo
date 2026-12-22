// Pure port of the Slovenian address formatting of l10n_si.
//
// Source: odoo-old/addons/l10n_si/data/res_country_data.xml:24-27 (Odoo 20 @
// 67611077d3ee), which sets res.country.address_format on base.si, and the
// formatter it feeds, base res_partner._display_address
// (odoo-old/odoo/addons/base/models/res_partner.py:1309-1341). The address view
// (res_country_data.xml:3-23) is UI and not ported.

/** The address_format l10n_si assigns to Slovenia (res_country_data.xml:26). */
export const SI_ADDRESS_FORMAT = '%(street)s\n%(street2)s\n%(zip)s %(city)s\n%(country_name)s';

export interface SiAddressInput {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly countryName?: string | null;
  /** commercial_company_name, prepended by _prepare_display_address when the partner has a parent. */
  readonly parentName?: string | null;
  /** state_code/state_name/country_code are part of Odoo's substitution map but not of this format. */
  readonly stateCode?: string | null;
  readonly stateName?: string | null;
  readonly countryCode?: string | null;
}

/**
 * _display_address with SI's format: substitute the known fields, collapse
 * runs of two or more spaces to one, then strip and drop empty lines. Odoo's
 * `defaultdict(str, ...)` makes a missing key empty, so every field is optional.
 */
export function formatSiAddress(input: SiAddressInput, separator = '\n'): string {
  const values: Readonly<Record<string, string>> = {
    street: input.street ?? '',
    street2: input.street2 ?? '',
    zip: input.zip ?? '',
    city: input.city ?? '',
    country_name: input.countryName ?? '',
    state_code: input.stateCode ?? '',
    state_name: input.stateName ?? '',
    country_code: input.countryCode ?? '',
    parent_name: input.parentName ?? '',
  };
  const format = input.parentName ? `%(parent_name)s\n${SI_ADDRESS_FORMAT}` : SI_ADDRESS_FORMAT;
  const address = format.replace(/%\((\w+)\)s/g, (whole, name: string) => values[name] ?? whole);
  return address
    .replace(/ {2,}/g, ' ')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .join(separator);
}
