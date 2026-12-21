import { reorderAddressFields } from '@odoo/addon-base';

// Country data of Odoo 20 l10n_pa.
// Source: odoo-old/addons/l10n_pa/data/res_country_data.xml:4-7.

/** ISO code of the country the localization targets (`base.pa`). */
export const PA_COUNTRY_CODE = 'PA';

/**
 * `res.country.address_format` written by res_country_data.xml:6. The
 * corregimiento line sits between street2 and the city, and the state is the
 * state name (not the code).
 */
export const PA_ADDRESS_FORMAT =
  '%(street)s\n%(street2)s\n%(l10n_pa_corregimiento_name)s\n%(city)s\n%(state_name)s\n%(country_name)s';

/** `res.country.enforce_cities` written by res_country_data.xml:5. */
export const PA_ENFORCE_CITIES = true;

/**
 * Reorders an address form's fields for the Panama format, using the
 * base-module city-line reordering (_view_get_address,
 * odoo/addons/base/models/res_partner.py:187-196, ported as
 * `reorderAddressFields` in packages/addon-base). With the PA format the
 * city line holds only `city`, so zip and state follow it in that order.
 */
export function paAddressFieldOrder(fields: readonly string[]): string[] {
  return reorderAddressFields(fields, PA_ADDRESS_FORMAT);
}
