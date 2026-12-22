// Pure port of the company/partner country helpers of Odoo 20's l10n_pl_edi.
//
// Sources:
//   odoo-old/addons/l10n_pl_edi/models/res_company.py:17-22
//   odoo-old/addons/l10n_pl_edi/models/res_partner.py:7-20
//   odoo-old/odoo/addons/base/models/res_partner.py:1309-1341 (_prepare_display_address / _display_address)
//   odoo-old/odoo/addons/base/data/res_country_data.xml:1216-1223 (PL address format)

/** res.company._compute_l10n_pl_edi_register (res_company.py:17-22): enabled iff a certificate is set. */
export function isKsefRegisterEnabled(hasCertificate: boolean): boolean {
  return Boolean(hasCertificate);
}

/**
 * res.partner._get_suggested_invoice_edi_format (res_partner.py:9-14): a Polish
 * partner suggests the FA(3) format. Other countries defer to the base
 * implementation, which is not modelled here, so they return undefined.
 */
export function suggestedInvoiceEdiFormat(countryCode: string | null): 'fa3_pl' | undefined {
  return countryCode === 'PL' ? 'fa3_pl' : undefined;
}

/**
 * res.partner._get_address_format (res_partner.py:16-20) with the
 * 'without_country_name' context: drop the country line from the format.
 * Python's str.replace replaces every occurrence; JS replaceAll does the same.
 */
export function addressFormatWithoutCountryName(addressFormat: string): string {
  return addressFormat.replaceAll('\n%(country_name)s', '');
}

/** The Polish address format shipped by base (res_country_data.xml:1216-1223). */
export const PL_ADDRESS_FORMAT = '%(street)s\n%(street2)s\n%(zip)s %(city)s\n%(country_name)s';

/** Address values _prepare_display_address fills from a partner (res_partner.py:1311-1326). */
export interface AddressValues {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly stateCode?: string | null;
  readonly stateName?: string | null;
  readonly countryCode?: string | null;
  readonly countryName?: string | null;
  readonly parentName?: string | null;
}

export interface DisplayAddressOptions {
  readonly withoutName?: boolean;
  readonly separator?: string;
}

/**
 * _display_address (res_partner.py:1328-1341): format the address template with
 * the partner values (missing ones are empty), collapse repeated spaces, then
 * trim each line, drop empty lines and join with the separator.
 */
export function displayAddress(
  addressFormat: string,
  values: AddressValues,
  options: DisplayAddressOptions = {},
): string {
  const separator = options.separator ?? '\n';
  const args: Record<string, string> = {
    state_code: values.stateCode ?? '',
    state_name: values.stateName ?? '',
    country_code: values.countryCode ?? '',
    country_name: values.countryName ?? '',
    parent_name: options.withoutName ? '' : (values.parentName ?? ''),
    street: values.street ?? '',
    street2: values.street2 ?? '',
    zip: values.zip ?? '',
    city: values.city ?? '',
  };
  let format = addressFormat;
  if (!options.withoutName && values.parentName) {
    format = '%(parent_name)s\n' + format;
  }
  const address = format.replace(/%\((\w+)\)s/g, (_match, key: string) => args[key] ?? '');
  return address
    .replace(/ {2,}/g, ' ')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join(separator);
}
