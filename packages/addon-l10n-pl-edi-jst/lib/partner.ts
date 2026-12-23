// Partner snapshot and address rendering for the JST template values.
//
// Sources:
//   odoo-old/addons/l10n_pl_edi_jst/models/account_move.py:14-15 (get_address)
//   odoo-old/odoo/addons/base/models/res_partner.py:1306-1341
//     (_get_address_format / _prepare_display_address / _display_address)
//   odoo-old/odoo/addons/base/data/res_country_data.xml:1216-1223 (PL format)
import { type AddressParts, displayAddress } from '@odoo/addon-base';

/**
 * The res.partner values the JST addon reads. AddressParts carries the address
 * fields _display_address fills; name, vat, email and phone are the other
 * fields the template reads.
 */
export interface JstPartner extends AddressParts {
  readonly name: string;
  readonly vat?: string | null;
  readonly email?: string | null;
  readonly phone?: string | null;
}

/**
 * get_address (account_move.py:14-15): _display_address(True) then collapse
 * every run of newlines to one space.
 *
 * without_name is the only argument: unlike the parent's own get_address
 * (l10n_pl_edi/models/account_move.py:151-152) it passes no
 * without_country_name context and no separator, so the country name stays in
 * the address. countryAddressFormat is the partner's country address format;
 * the caller resolves country_name and state codes like the ORM would.
 */
export function displayJstAddress(partner: JstPartner): string {
  return displayAddress(partner, { withoutName: true }).replace(/\n+/g, ' ');
}
