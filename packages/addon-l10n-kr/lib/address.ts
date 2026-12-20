import { displayAddress, type AddressParts, type DisplayAddressOptions } from '@odoo/addon-base';

/**
 * Korean address layout of l10n_kr res_country_data.xml.
 *
 * The address form view (res_country_data.xml:3-27) is not ported; only its
 * field order is recorded. Rendering reuses addon-base's _display_address port
 * with the KR country format.
 */

/**
 * res.country.address_format for Korea (res_country_data.xml:30):
 * country, state, then city, building/road, apartment/floor and ZIP.
 */
export const KR_ADDRESS_FORMAT =
  '%(country_name)s %(state_name)s\n%(city)s %(street2)s %(street)s %(zip)s';

/** Field order of the KR address form (res_country_data.xml:11-22). */
export const KR_ADDRESS_VIEW_FIELDS = [
  'country_id',
  'state_id',
  'city',
  'street2',
  'street',
  'zip',
] as const;

export type KrAddressViewField = (typeof KR_ADDRESS_VIEW_FIELDS)[number];

/** Address parts without the country format: the KR format is always used. */
export type KrAddressParts = Omit<AddressParts, 'countryAddressFormat'>;

/**
 * _display_address with the KR country template (res_country_data.xml:30).
 * Parts are already-resolved values; no ORM lookup or translation runs.
 */
export function formatKrAddress(
  parts: KrAddressParts,
  options: DisplayAddressOptions = {},
): string {
  return displayAddress({ ...parts, countryAddressFormat: KR_ADDRESS_FORMAT }, options);
}
