/**
 * `stdnum.gr.vat.compact`, the only VAT helper the e-invoo addon uses.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo/models/account_edi_proxy_user.py:1` imports
 * `stdnum.gr.vat` and `:48` compacts the company VAT into the proxy
 * identification.
 */

/** Separators removed by `stdnum.util.clean(number, ' -./:')`. */
const SEPARATORS = /[ ./:-]/g;

/**
 * `stdnum.gr.vat.compact`: remove ` -./:` separators, upper-case, drop an
 * `EL`/`GR` prefix and left-pad the old 8-digit form to 9 digits.
 */
export function greekVatCompact(number: string | null | undefined): string {
  let compact = (number ?? '').replace(SEPARATORS, '').toUpperCase();
  if (compact.startsWith('EL') || compact.startsWith('GR')) {
    compact = compact.slice(2);
  }
  return compact.length === 8 ? `0${compact}` : compact;
}
